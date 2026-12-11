import type { ErrorRequestHandler } from 'express';
import { AppError, formatErrorEnvelope } from '../../shared/errors.js';
import type { AppLogger } from '../../shared/logger.js';

interface BodyParserError {
  type?: string;
  status?: number;
}

/** Central Express error handler returning standard JSON envelopes without leaking internals. */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (res.headersSent) {
    return;
  }

  const requestId = typeof res.locals.requestId === 'string' ? res.locals.requestId : 'unknown';

  if (err instanceof AppError) {
    res.status(err.status).json(formatErrorEnvelope(err.code, err.message, requestId, err.details));
    return;
  }

  const parserErr = err as BodyParserError;
  if (parserErr?.type === 'entity.too.large' || parserErr?.status === 413) {
    res
      .status(413)
      .json(formatErrorEnvelope('PAYLOAD_TOO_LARGE', 'Request payload too large', requestId));
    return;
  }

  if (parserErr?.type === 'entity.parse.failed') {
    res.status(400).json(formatErrorEnvelope('VALIDATION_ERROR', 'Malformed JSON body', requestId));
    return;
  }

  res.status(500).json(formatErrorEnvelope('INTERNAL', 'Internal server error', requestId));
};

/** Factory returning the central error handler wired with an optional logger (Gap Slice 2 RED). */
export function createErrorHandler(_logger?: AppLogger): ErrorRequestHandler {
  return errorHandler;
}
