import express, { type Express } from 'express';
import { requestIdMiddleware } from './http/middleware/request-id.js';
import { formatErrorEnvelope } from './shared/errors.js';

/** Creates the Express application instance without binding a network port. */
export function createApp(): Express {
  const app = express();

  app.use(requestIdMiddleware);

  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use((_req, res) => {
    const requestId = typeof res.locals.requestId === 'string' ? res.locals.requestId : 'unknown';
    res.status(404).json(formatErrorEnvelope('NOT_FOUND', 'Route not found', requestId));
  });

  return app;
}
