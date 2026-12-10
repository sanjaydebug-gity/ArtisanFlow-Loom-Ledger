import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError, sendError } from '../utils/response.js';
import { logger } from '../config/logger.js';

export function notFoundHandler(req: Request, res: Response) {
  return sendError(res, 'NOT_FOUND', `Route not found: ${req.method} ${req.originalUrl}`, 404);
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return sendError(res, err.code, err.message, err.status, err.details);
  }

  if (err instanceof ZodError) {
    return sendError(
      res,
      'VALIDATION_ERROR',
      'Validation failed',
      422,
      err.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
    );
  }

  if (typeof err === 'object' && err !== null && 'code' in err && (err as { code?: number }).code === 11000) {
    return sendError(res, 'CONFLICT', 'Duplicate record already exists', 409);
  }

  logger.error({ err: err instanceof Error ? err.message : String(err), path: req.path }, 'Unhandled server error');
  return sendError(res, 'SERVER_ERROR', 'An internal server error occurred', 500);
}
