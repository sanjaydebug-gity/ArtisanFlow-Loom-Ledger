import rateLimit from 'express-rate-limit';
import type { Request } from 'express';
import { AuditLogModel } from '../db/models/index.js';
import { maskPhone } from '../utils/crypto.js';

const skipInTest = () => process.env.NODE_ENV === 'test';

export const generalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  skip: skipInTest,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    data: null,
    error: { code: 'RATE_LIMITED', message: 'Too many requests, slow down.', details: [] },
  },
});

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skip: skipInTest,
  keyGenerator: (req) => `${req.ip}:${String(req.body?.identifier || req.body?.mobile || '')}`,
  message: {
    success: false,
    data: null,
    error: { code: 'RATE_LIMITED', message: 'Too many login attempts. Try again in 15 minutes.', details: [] },
  },
});

export const otpLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 3,
  skip: skipInTest,
  keyGenerator: (req) => `${req.ip}:${String(req.body?.mobile || '')}`,
  message: {
    success: false,
    data: null,
    error: { code: 'RATE_LIMITED', message: 'OTP limit reached. Wait 10 minutes before requesting again.', details: [] },
  },
});

export async function recordAudit(params: {
  req?: Request;
  actorId?: string;
  actorName?: string;
  actorRole?: string;
  action: string;
  entityType: string;
  entityId?: string;
  clusterId?: string;
  metadata?: Record<string, unknown>;
}) {
  const actorId = params.actorId ?? params.req?.user?.id ?? 'system';
  const actorName = params.actorName ?? params.req?.user?.name ?? 'System';
  const actorRole = params.actorRole ?? params.req?.user?.role ?? 'system';
  const rawIp = params.req?.ip ?? '127.0.0.1';
  const ipMasked = rawIp.includes('.') ? rawIp.replace(/\.\d+$/, '.xx') : maskPhone(rawIp);

  await AuditLogModel.create({
    id: `AUD-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
    actorId,
    actorName,
    actorRole,
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId,
    clusterId: params.clusterId,
    device: String(params.req?.headers['user-agent'] ?? 'API Client').slice(0, 60),
    ipMasked,
    metadata: params.metadata,
  }).catch(() => null);
}
