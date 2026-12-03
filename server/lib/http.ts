import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { ApiError } from './ledger.ts';

export const wrap =
  (handler: (req: Request, res: Response) => Promise<unknown> | unknown): RequestHandler =>
  (req, res, next) => {
    try {
      const result = handler(req, res);
      if (result instanceof Promise) result.catch(next);
    } catch (error) {
      next(error);
    }
  };

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (error instanceof ApiError) {
    res.status(error.status).json({ error: error.message, code: error.code, details: error.details ?? null });
    return;
  }
  const message = error instanceof Error ? error.message : 'Unexpected error';
  if (/UNIQUE constraint failed/.test(message)) {
    res.status(409).json({ error: 'That action was already recorded.', code: 'duplicate' });
    return;
  }
  console.error('[api] unhandled', error);
  res.status(500).json({ error: 'Something went wrong on our side.', code: 'internal' });
}

export function requireString(value: unknown, field: string, max = 5000): string {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) throw new ApiError(400, `${field} is required`);
  if (text.length > max) throw new ApiError(400, `${field} is too long`);
  return text;
}
