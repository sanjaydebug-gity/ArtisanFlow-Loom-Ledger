import type { Response } from 'express';

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | '2FA_REQUIRED'
  | 'ACCOUNT_LOCKED'
  | 'RATE_LIMITED'
  | 'INSUFFICIENT_STOCK'
  | 'APPROVAL_REQUIRED'
  | 'INVALID_STATE_TRANSITION'
  | 'IDEMPOTENCY_CONFLICT'
  | 'SERVER_ERROR';

export class AppError extends Error {
  code: ApiErrorCode;
  status: number;
  details: Array<{ field?: string; message: string }>;

  constructor(
    code: ApiErrorCode,
    message: string,
    status = 400,
    details: Array<{ field?: string; message: string }> = [],
  ) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export function sendSuccess<T>(
  res: Response,
  data: T,
  meta?: { page: number; limit: number; total: number },
  status = 200,
) {
  return res.status(status).json({
    success: true,
    data,
    meta: meta ?? {
      page: 1,
      limit: Array.isArray(data) ? data.length : 1,
      total: Array.isArray(data) ? data.length : 1,
    },
    error: null,
  });
}

export function sendError(
  res: Response,
  code: ApiErrorCode,
  message: string,
  status = 400,
  details: Array<{ field?: string; message: string }> = [],
) {
  return res.status(status).json({
    success: false,
    data: null,
    error: { code, message, details },
  });
}

export function parsePagination(query: Record<string, unknown>) {
  const page = Math.max(1, Number(query.page ?? 1) || 1);
  const limit = Math.max(1, Math.min(500, Number(query.limit ?? 100) || 100));
  const skip = (page - 1) * limit;
  const sortRaw = typeof query.sort === 'string' && query.sort.trim() ? query.sort.trim() : '-createdAt';
  const sort: Record<string, 1 | -1> = {};
  for (const part of sortRaw.split(',')) {
    const field = part.trim();
    if (!field) continue;
    if (field.startsWith('-')) sort[field.slice(1)] = -1;
    else sort[field] = 1;
  }
  return { page, limit, skip, sort };
}
