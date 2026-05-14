import type { Request, Response, NextFunction } from 'express';

export interface AppError extends Error {
  statusCode?: number;
  code?: string;
}

export function errorMiddleware(
  err: AppError,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const statusCode = err.statusCode ?? 500;
  const code = err.code ?? 'INTERNAL_ERROR';

  if (statusCode === 500) {
    console.error('[ERROR]', err);
  }

  const message = statusCode === 500 ? 'An unexpected error occurred' : err.message;

  res.status(statusCode).json({ success: false, error: message, code });
}
