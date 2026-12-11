import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

const MAX_REQUEST_ID_LENGTH = 128;

/** Assigns or propagates a bounded x-request-id header and stores it in res.locals.requestId. */
export function requestIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.header('x-request-id')?.trim();
  const requestId =
    incoming && incoming.length > 0 && incoming.length <= MAX_REQUEST_ID_LENGTH
      ? incoming
      : randomUUID();

  res.locals.requestId = requestId;
  res.setHeader('x-request-id', requestId);
  next();
}

/** Reads the per-request correlation ID attached by requestIdMiddleware. */
export function getRequestId(res: Response): string {
  return typeof res.locals.requestId === 'string' ? res.locals.requestId : 'unknown';
}
