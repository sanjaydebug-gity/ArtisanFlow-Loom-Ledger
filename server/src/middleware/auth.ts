import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { getEnv } from '../config/env.js';
import { AppError } from '../utils/response.js';

export interface AuthContext {
  id: string;
  email: string;
  name: string;
  role: string;
  clusterIds: string[];
  memberId?: string;
  impersonatorId?: string;
  sessionId?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthContext;
    }
  }
}

export function signAccessToken(payload: AuthContext): string {
  return jwt.sign(payload, getEnv().JWT_ACCESS_SECRET, { expiresIn: '15m' });
}

export function signRefreshToken(payload: { userId: string; sessionId: string; familyId: string }): string {
  return jwt.sign(payload, getEnv().JWT_REFRESH_SECRET, { expiresIn: '30d' });
}

export function signChallengeToken(userId: string): string {
  return jwt.sign({ userId, purpose: '2fa_challenge' }, getEnv().JWT_ACCESS_SECRET, {
    expiresIn: '5m',
  });
}

function extractAccessToken(req: Request): string | null {
  const cookieToken = req.cookies?.af_access as string | undefined;
  if (cookieToken) return cookieToken;
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) return auth.slice(7);
  return null;
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = extractAccessToken(req);
  if (!token) {
    return next(new AppError('UNAUTHENTICATED', 'Authentication required', 401));
  }
  try {
    const decoded = jwt.verify(token, getEnv().JWT_ACCESS_SECRET) as AuthContext;
    req.user = decoded;
    return next();
  } catch {
    return next(new AppError('UNAUTHENTICATED', 'Session token expired or invalid', 401));
  }
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const token = extractAccessToken(req);
  if (token) {
    try {
      req.user = jwt.verify(token, getEnv().JWT_ACCESS_SECRET) as AuthContext;
    } catch {
      // ignore invalid optional token
    }
  }
  next();
}
