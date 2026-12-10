import type { NextFunction, Request, Response } from 'express';
import { IdempotencyKeyModel } from '../db/models/index.js';
import { AppError } from '../utils/response.js';

export function idempotency(options: { required?: boolean } = {}) {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'POST') return next();
    const key = req.headers['idempotency-key'] as string | undefined;

    if (!key) {
      if (options.required) {
        return next(
          new AppError('VALIDATION_ERROR', 'Idempotency-Key header is required on this operation', 400),
        );
      }
      return next();
    }

    const userId = req.user?.id ?? 'anonymous';
    const existing = await IdempotencyKeyModel.findOne({ key, userId }).lean();
    if (existing) {
      return res.status(existing.statusCode || 200).json(existing.responseBody);
    }

    const origJson = res.json.bind(res);
    res.json = ((body: unknown) => {
      if (res.statusCode < 500) {
        void IdempotencyKeyModel.updateOne(
          { key, userId },
          {
            $setOnInsert: {
              key,
              userId,
              method: req.method,
              path: req.originalUrl,
              statusCode: res.statusCode,
              responseBody: body,
              createdAt: new Date(),
            },
          },
          { upsert: true },
        ).catch(() => null);
      }
      return origJson(body);
    }) as typeof res.json;

    return next();
  };
}
