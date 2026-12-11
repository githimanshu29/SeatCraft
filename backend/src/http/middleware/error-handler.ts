import type { ErrorRequestHandler } from 'express';
import { AppError, formatErrorEnvelope } from '../../shared/errors.js';
import { createLogger, type AppLogger } from '../../shared/logger.js';

interface BodyParserError {
  type?: string;
  status?: number;
}

/** Creates the central error handler with headersSent delegation and safe 500 logging. */
export function createErrorHandler(logger: AppLogger = createLogger()): ErrorRequestHandler {
  return (err, req, res, next) => {
    if (res.headersSent) {
      next(err);
      return;
    }

    const requestId = typeof res.locals.requestId === 'string' ? res.locals.requestId : 'unknown';

    if (err instanceof AppError) {
      res
        .status(err.status)
        .json(formatErrorEnvelope(err.code, err.message, requestId, err.details));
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
      res
        .status(400)
        .json(formatErrorEnvelope('VALIDATION_ERROR', 'Malformed JSON body', requestId));
      return;
    }

    logger.error(
      {
        requestId,
        method: req.method,
        path: req.originalUrl ?? req.url,
        headers: req.headers,
        err,
      },
      'Unhandled server error',
    );

    res.status(500).json(formatErrorEnvelope('INTERNAL', 'Internal server error', requestId));
  };
}

export const errorHandler: ErrorRequestHandler = createErrorHandler();
