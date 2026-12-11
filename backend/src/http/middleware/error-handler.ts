import type { ErrorRequestHandler } from 'express';
import { formatErrorEnvelope } from '../../shared/errors.js';

/** Central Express error handler returning a 500 envelope without leaking stack or internal details. */
export const errorHandler: ErrorRequestHandler = (_err, _req, res, _next) => {
  if (res.headersSent) {
    return;
  }

  const requestId = typeof res.locals.requestId === 'string' ? res.locals.requestId : 'unknown';
  res.status(500).json(formatErrorEnvelope('INTERNAL', 'Internal server error', requestId));
};
