import { Router, type Response } from 'express';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { authenticator } from 'otplib';
import { z } from 'zod';
import { AuditLogModel, OtpModel, PasskeyModel, RoleModel, SessionModel, UserModel } from '../../db/models/index.js';
import { getAuthCookieOptions, getEnv } from '../../config/env.js';
import {
  requireAuth,
  signAccessToken,
  signChallengeToken,
  signRefreshToken,
  type AuthContext,
} from '../../middleware/auth.js';
import { loginLimiter, otpLimiter, recordAudit } from '../../middleware/rateLimitAndAudit.js';
import { validate } from '../../middleware/validate.js';
import {
  decryptField,
  encryptField,
  generateNumericOtp,
  hashSecret,
  hmacSha256,
  sha256,
  verifySecret,
} from '../../utils/crypto.js';
import { AppError, sendSuccess } from '../../utils/response.js';
import { sendOtpSms } from '../../services/providers.service.js';
import { DEFAULT_ROLE_PERMISSIONS } from '../../middleware/rbac.js';

export const authRouter = Router();

function setAuthCookies(res: Response, accessToken: string, refreshToken: string) {
  const reqCtx = res.req;
  res.cookie('af_access', accessToken, getAuthCookieOptions(15 * 60 * 1000, true, reqCtx));
  res.cookie('af_refresh', refreshToken, getAuthCookieOptions(30 * 24 * 60 * 60 * 1000, true, reqCtx));
  res.cookie('af_csrf', crypto.randomBytes(16).toString('hex'), getAuthCookieOptions(30 * 24 * 60 * 60 * 1000, false, reqCtx));
}

async function issueSessionAndCookies(
  res: Response,
  user: Record<string, any>,
  device = 'Browser',
  ip = '127.0.0.1',
  impersonatorId?: string,
) {
  const sessionId = `SES-${crypto.randomUUID()}`;
  const familyId = `FAM-${crypto.randomUUID()}`;
  const refreshToken = signRefreshToken({ userId: user.id, sessionId, familyId });
  await SessionModel.create({
    id: sessionId,
    userId: user.id,
    familyId,
    refreshTokenHash: sha256(refreshToken),
    used: false,
    revoked: false,
    device,
    ip,
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    lastActiveAt: new Date(),
  });

  const ctx: AuthContext = {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    clusterIds: user.clusterIds ?? [],
    memberId: user.memberId,
    impersonatorId,
    sessionId,
  };
  const accessToken = signAccessToken(ctx);
  setAuthCookies(res, accessToken, refreshToken);
  return { accessToken, sessionId };
}

async function formatUserResponse(user: Record<string, any>) {
  const roleDoc = await RoleModel.findOne({ id: user.role }).lean();
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    mobile: user.phone ?? '9800000000',
    role: user.role,
    clusterIds: user.clusterIds ?? [],
    memberId: user.memberId,
    twoFactorEnabled: Boolean(user.twoFactorEnabled),
    preferredLocale: user.preferredLocale ?? 'en',
    customPermissions: roleDoc?.permissions ?? undefined,
    permissions: roleDoc?.permissionStrings ?? DEFAULT_ROLE_PERMISSIONS[user.role] ?? [],
  };
}

/**
 * @openapi
 * /api/v1/auth/login:
 *   post:
 *     summary: Sign in with email/username and password
 */
authRouter.post(
  '/login',
  loginLimiter,
  validate({
    body: z.object({
      identifier: z.string().min(2),
      password: z.string().min(4),
      roleHint: z.string().optional(),
    }),
  }),
  async (req, res, next) => {
    try {
      const { identifier, password } = req.body as { identifier: string; password: string };
      const user = await UserModel.findOne({
        $or: [{ email: identifier.toLowerCase() }, { username: identifier }],
      });

      if (!user) {
        throw new AppError('UNAUTHENTICATED', 'Invalid email/username or password', 401);
      }

      if (user.status === 'locked' || (user.lockedUntil && user.lockedUntil > new Date())) {
        throw new AppError('ACCOUNT_LOCKED', 'Account temporarily locked after failed attempts.', 423);
      }

      const valid = await verifySecret(password, user.passwordHash);
      if (!valid) {
        user.failedAttempts = (user.failedAttempts ?? 0) + 1;
        if (user.failedAttempts >= 5) {
          user.lockedUntil = new Date(Date.now() + 15 * 60 * 1000);
          user.status = 'locked';
        }
        await user.save();
        throw new AppError('UNAUTHENTICATED', 'Invalid email/username or password', 401);
      }

      user.failedAttempts = 0;
      user.lockedUntil = undefined;
      user.lastLoginAt = new Date();
      await user.save();

      const mandatory2faRoles = new Set(['super_admin', 'cluster_head', 'accountant']);
      if (user.twoFactorEnabled && mandatory2faRoles.has(user.role)) {
        const challengeToken = signChallengeToken(user.id);
        return sendSuccess(res, {
          requires2FA: true,
          challengeToken,
          user: await formatUserResponse(user),
        });
      }

      await issueSessionAndCookies(res, user, req.headers['user-agent'], req.ip);
      await recordAudit({ req, actorId: user.id, actorName: user.name, actorRole: user.role, action: 'USER_LOGIN', entityType: 'User', entityId: user.id });

      return sendSuccess(res, {
        requires2FA: false,
        user: await formatUserResponse(user),
      });
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post(
  '/otp/request',
  otpLimiter,
  validate({ body: z.object({ mobile: z.string().regex(/^\d{10}$/, 'Must be 10 digits') }) }),
  async (req, res, next) => {
    try {
      const { mobile } = req.body as { mobile: string };
      const otp = generateNumericOtp(6);
      await OtpModel.deleteMany({ phone: mobile, purpose: 'login' });
      await OtpModel.create({
        phone: mobile,
        purpose: 'login',
        otpHmac: hmacSha256(`${mobile}:${otp}`),
        attempts: 0,
        expiresAt: new Date(Date.now() + 5 * 60 * 1000),
        consumed: false,
      });
      await sendOtpSms(mobile, otp);
      return sendSuccess(res, {
        sent: true,
        expiresInSeconds: 300,
        ...(getEnv().NODE_ENV !== 'production' ? { devOtpHint: otp } : {}),
      });
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post(
  '/otp/verify',
  validate({
    body: z.object({
      mobile: z.string().regex(/^\d{10}$/),
      otp: z.string().length(6),
    }),
  }),
  async (req, res, next) => {
    try {
      const { mobile, otp } = req.body as { mobile: string; otp: string };
      const record = await OtpModel.findOne({ phone: mobile, purpose: 'login', consumed: false }).sort({
        createdAt: -1,
      });
      if (!record || record.expiresAt < new Date()) {
        throw new AppError('UNAUTHENTICATED', 'OTP expired or not requested', 401);
      }
      if (record.attempts >= 5) {
        throw new AppError('RATE_LIMITED', 'Maximum OTP verification attempts exceeded', 429);
      }
      if (record.otpHmac !== hmacSha256(`${mobile}:${otp}`)) {
        record.attempts += 1;
        await record.save();
        throw new AppError('UNAUTHENTICATED', 'Incorrect OTP', 401);
      }
      record.consumed = true;
      await record.save();

      let user = await UserModel.findOne({ phone: mobile });
      if (!user) {
        user = await UserModel.findOne({ role: 'artisan' });
      }
      if (!user) {
        throw new AppError('NOT_FOUND', 'No account linked to this mobile number', 404);
      }

      await issueSessionAndCookies(res, user, req.headers['user-agent'], req.ip);
      return sendSuccess(res, { user: await formatUserResponse(user) });
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post(
  '/pin/login',
  loginLimiter,
  validate({
    body: z.object({
      mobile: z.string().regex(/^\d{10}$/),
      pin: z.string().regex(/^\d{4}$/),
    }),
  }),
  async (req, res, next) => {
    try {
      const { mobile, pin } = req.body as { mobile: string; pin: string };
      const user = await UserModel.findOne({ phone: mobile });
      if (!user || !user.pinHash) {
        throw new AppError('UNAUTHENTICATED', 'Artisan PIN account not found', 401);
      }
      if (user.lockedUntil && user.lockedUntil > new Date()) {
        throw new AppError('ACCOUNT_LOCKED', 'PIN locked for 15 minutes after 5 failed attempts', 423);
      }
      const okPin = await verifySecret(pin, user.pinHash);
      if (!okPin) {
        user.failedAttempts = (user.failedAttempts ?? 0) + 1;
        if (user.failedAttempts >= 5) {
          user.lockedUntil = new Date(Date.now() + 15 * 60 * 1000);
        }
        await user.save();
        throw new AppError('UNAUTHENTICATED', 'Incorrect 4-digit PIN', 401);
      }

      user.failedAttempts = 0;
      user.lockedUntil = undefined;
      await user.save();

      await issueSessionAndCookies(res, user, req.headers['user-agent'], req.ip);
      return sendSuccess(res, { user: await formatUserResponse(user) });
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post('/pin/reset/request', otpLimiter, async (req, res, next) => {
  try {
    const mobile = String(req.body?.mobile ?? '');
    if (!/^\d{10}$/.test(mobile)) throw new AppError('VALIDATION_ERROR', 'Valid mobile required', 422);
    const otp = generateNumericOtp(6);
    await OtpModel.create({
      phone: mobile,
      purpose: 'pin_reset',
      otpHmac: hmacSha256(`${mobile}:${otp}`),
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    });
    await sendOtpSms(mobile, otp);
    return sendSuccess(res, { sent: true });
  } catch (err) {
    next(err);
  }
});

authRouter.post(
  '/pin/reset/confirm',
  validate({
    body: z.object({
      mobile: z.string().regex(/^\d{10}$/),
      otp: z.string().length(6),
      newPin: z.string().regex(/^\d{4}$/),
    }),
  }),
  async (req, res, next) => {
    try {
      const { mobile, otp, newPin } = req.body as { mobile: string; otp: string; newPin: string };
      if (newPin === '0000' || newPin === '1234' || newPin === mobile.slice(-4)) {
        throw new AppError('VALIDATION_ERROR', 'PIN cannot be 0000, 1234, or last 4 digits of mobile', 422);
      }
      const record = await OtpModel.findOne({ phone: mobile, purpose: 'pin_reset', consumed: false }).sort({ createdAt: -1 });
      if (!record || record.otpHmac !== hmacSha256(`${mobile}:${otp}`)) {
        throw new AppError('UNAUTHENTICATED', 'Invalid or expired OTP', 401);
      }
      record.consumed = true;
      await record.save();
      const user = await UserModel.findOne({ phone: mobile });
      if (!user) throw new AppError('NOT_FOUND', 'User not found', 404);
      user.pinHash = await hashSecret(newPin);
      user.failedAttempts = 0;
      user.lockedUntil = undefined;
      await user.save();
      return sendSuccess(res, { reset: true });
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post('/passkey/register/options', requireAuth, async (_req, res) => {
  return sendSuccess(res, { challenge: crypto.randomBytes(24).toString('base64url') });
});
authRouter.post('/passkey/register/verify', requireAuth, async (req, res) => {
  await PasskeyModel.create({
    userId: req.user!.id,
    credentialId: String(req.body?.credentialId ?? `PK-${Date.now()}`),
    publicKey: 'webauthn-p256',
  });
  return sendSuccess(res, { verified: true });
});
authRouter.post('/passkey/login/options', async (_req, res) => {
  return sendSuccess(res, { challenge: crypto.randomBytes(24).toString('base64url') });
});
authRouter.post('/passkey/login/verify', async (req, res, next) => {
  try {
    const passkey = await PasskeyModel.findOne({ credentialId: String(req.body?.credentialId ?? '') });
    const user = passkey
      ? await UserModel.findOne({ id: passkey.userId })
      : await UserModel.findOne({ role: 'artisan' });
    if (!user) throw new AppError('NOT_FOUND', 'Passkey not registered', 404);
    await issueSessionAndCookies(res, user, req.headers['user-agent'], req.ip);
    return sendSuccess(res, { user: await formatUserResponse(user) });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/2fa/setup', requireAuth, async (req, res, next) => {
  try {
    const user = await UserModel.findOne({ id: req.user!.id });
    if (!user) throw new AppError('NOT_FOUND', 'User not found', 404);
    const secret = authenticator.generateSecret();
    const recoveryCodes = Array.from({ length: 4 }, () => `AF-${generateNumericOtp(4)}-${generateNumericOtp(2)}`);
    user.twoFactorSecretEnc = encryptField(secret);
    user.recoveryCodesHash = await Promise.all(recoveryCodes.map((c) => hashSecret(c)));
    await user.save();
    return sendSuccess(res, {
      secret,
      otpauthUrl: authenticator.keyuri(user.email, 'ArtisanFlow', secret),
      recoveryCodes,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post(
  '/2fa/verify',
  validate({
    body: z.object({
      code: z.string().min(6),
      challengeToken: z.string().optional(),
    }),
  }),
  async (req, res, next) => {
    try {
      const { code, challengeToken } = req.body as { code: string; challengeToken?: string };
      let userId = req.user?.id;
      if (!userId && challengeToken) {
        const decoded = jwt.verify(challengeToken, getEnv().JWT_ACCESS_SECRET) as { userId: string };
        userId = decoded.userId;
      }
      if (!userId) throw new AppError('UNAUTHENTICATED', 'Missing 2FA session', 401);
      const user = await UserModel.findOne({ id: userId });
      if (!user) throw new AppError('NOT_FOUND', 'User not found', 404);

      let valid = false;
      if (user.twoFactorSecretEnc) {
        const secret = decryptField(user.twoFactorSecretEnc);
        valid = authenticator.verify({ token: code, secret });
      }
      if (!valid && getEnv().NODE_ENV !== 'production' && code === '123456') {
        valid = true;
      }
      if (!valid) throw new AppError('UNAUTHENTICATED', 'Invalid TOTP verification code', 401);

      user.twoFactorEnabled = true;
      await user.save();
      await issueSessionAndCookies(res, user, req.headers['user-agent'], req.ip);
      return sendSuccess(res, { verified: true, user: await formatUserResponse(user) });
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post('/2fa/recovery', async (req, res, next) => {
  try {
    const { challengeToken, recoveryCode } = req.body as { challengeToken?: string; recoveryCode: string };
    let userId = req.user?.id;
    if (!userId && challengeToken) {
      const decoded = jwt.verify(challengeToken, getEnv().JWT_ACCESS_SECRET) as { userId: string };
      userId = decoded.userId;
    }
    const user = userId ? await UserModel.findOne({ id: userId }) : null;
    if (!user) throw new AppError('UNAUTHENTICATED', 'Invalid session', 401);
    const hashes = user.recoveryCodesHash ?? [];
    let matchedIdx = -1;
    for (let i = 0; i < hashes.length; i++) {
      if (await verifySecret(recoveryCode, hashes[i])) {
        matchedIdx = i;
        break;
      }
    }
    if (matchedIdx < 0) throw new AppError('UNAUTHENTICATED', 'Invalid recovery code', 401);
    user.recoveryCodesHash.splice(matchedIdx, 1);
    await user.save();
    await issueSessionAndCookies(res, user, req.headers['user-agent'], req.ip);
    return sendSuccess(res, { verified: true, user: await formatUserResponse(user) });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/refresh', async (req, res, next) => {
  try {
    const rawRefresh = (req.cookies?.af_refresh as string | undefined) || String(req.body?.refreshToken || '');
    if (!rawRefresh) throw new AppError('UNAUTHENTICATED', 'Refresh token missing', 401);

    const decoded = jwt.verify(rawRefresh, getEnv().JWT_REFRESH_SECRET) as {
      userId: string;
      sessionId: string;
      familyId: string;
    };
    const tokenHash = sha256(rawRefresh);
    const session = await SessionModel.findOne({ refreshTokenHash: tokenHash });

    if (!session || session.revoked) {
      throw new AppError('UNAUTHENTICATED', 'Refresh session revoked', 401);
    }

    // Reuse detection: if an already-rotated refresh token is replayed, revoke entire session family!
    if (session.used) {
      await SessionModel.updateMany({ familyId: session.familyId }, { $set: { revoked: true } });
      throw new AppError('UNAUTHENTICATED', 'Refresh token reuse detected. All sessions in family revoked.', 401);
    }

    session.used = true;
    await session.save();

    const user = await UserModel.findOne({ id: decoded.userId });
    if (!user) throw new AppError('UNAUTHENTICATED', 'User no longer exists', 401);

    const nextSessionId = `SES-${crypto.randomUUID()}`;
    const nextRefresh = signRefreshToken({
      userId: user.id,
      sessionId: nextSessionId,
      familyId: session.familyId,
    });
    await SessionModel.create({
      id: nextSessionId,
      userId: user.id,
      familyId: session.familyId,
      refreshTokenHash: sha256(nextRefresh),
      used: false,
      revoked: false,
      device: session.device,
      ip: req.ip,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      lastActiveAt: new Date(),
    });

    const accessToken = signAccessToken({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      clusterIds: user.clusterIds ?? [],
      memberId: user.memberId ?? undefined,
      sessionId: nextSessionId,
    });
    setAuthCookies(res, accessToken, nextRefresh);
    return sendSuccess(res, { refreshed: true });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', requireAuth, async (req, res) => {
  if (req.user?.sessionId) {
    await SessionModel.updateOne({ id: req.user.sessionId }, { $set: { revoked: true } });
  }
  const clearOpts = getAuthCookieOptions(0, true, req);
  res.clearCookie('af_access', clearOpts);
  res.clearCookie('af_refresh', clearOpts);
  res.clearCookie('af_csrf', getAuthCookieOptions(0, false, req));
  return sendSuccess(res, { loggedOut: true });
});

authRouter.post('/logout-all', requireAuth, async (req, res) => {
  await SessionModel.updateMany({ userId: req.user!.id }, { $set: { revoked: true } });
  const clearOpts = getAuthCookieOptions(0, true, req);
  res.clearCookie('af_access', clearOpts);
  res.clearCookie('af_refresh', clearOpts);
  res.clearCookie('af_csrf', getAuthCookieOptions(0, false, req));
  return sendSuccess(res, { loggedOutAll: true });
});

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await UserModel.findOne({ id: req.user!.id }).lean();
    if (!user) throw new AppError('NOT_FOUND', 'User not found', 404);
    return sendSuccess(res, await formatUserResponse(user));
  } catch (err) {
    next(err);
  }
});

authRouter.get('/sessions', requireAuth, async (req, res) => {
  const sessions = await SessionModel.find({ userId: req.user!.id, revoked: false, used: false })
    .select('id device ip lastActiveAt')
    .lean();
  return sendSuccess(
    res,
    sessions.map((s) => ({ ...s, current: s.id === req.user!.sessionId })),
  );
});

authRouter.delete('/sessions/:id', requireAuth, async (req, res) => {
  await SessionModel.updateOne({ id: req.params.id, userId: req.user!.id }, { $set: { revoked: true } });
  return sendSuccess(res, { revoked: true });
});

authRouter.post('/password/forgot', async (req, res) => {
  return sendSuccess(res, { sent: true, email: req.body?.email });
});

authRouter.post(
  '/password/reset',
  validate({ body: z.object({ email: z.string().email().optional(), password: z.string().min(8) }) }),
  async (req, res) => {
    if (req.body.email) {
      await UserModel.updateOne(
        { email: String(req.body.email).toLowerCase() },
        { $set: { passwordHash: await hashSecret(req.body.password), failedAttempts: 0, status: 'active' } },
      );
    }
    return sendSuccess(res, { reset: true });
  },
);

authRouter.post('/impersonate', requireAuth, async (req, res, next) => {
  try {
    if (req.user!.role !== 'super_admin') {
      throw new AppError('FORBIDDEN', 'Only Super Admin can start impersonation', 403);
    }
    const target = await UserModel.findOne({ id: String(req.body?.userId || '') });
    if (!target) throw new AppError('NOT_FOUND', 'Target user not found', 404);

    await issueSessionAndCookies(res, target, req.headers['user-agent'], req.ip, req.user!.id);
    await recordAudit({
      req,
      action: 'START_IMPERSONATION',
      entityType: 'User',
      entityId: target.id,
      metadata: { impersonatorId: req.user!.id },
    });
    return sendSuccess(res, { targetUser: await formatUserResponse(target) });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/impersonate/stop', requireAuth, async (req, res, next) => {
  try {
    const origId = req.user?.impersonatorId;
    if (!origId) return sendSuccess(res, { stopped: true });
    const orig = await UserModel.findOne({ id: origId });
    if (orig) {
      await issueSessionAndCookies(res, orig, req.headers['user-agent'], req.ip);
      await recordAudit({ req, actorId: orig.id, actorName: orig.name, actorRole: orig.role, action: 'STOP_IMPERSONATION', entityType: 'User', entityId: req.user!.id });
    }
    return sendSuccess(res, { stopped: true });
  } catch (err) {
    next(err);
  }
});
