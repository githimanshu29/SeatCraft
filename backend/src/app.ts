import express, { type Express } from 'express';
import type { Pool } from 'pg';
import type { AppEnv } from './config/env.js';
import { createErrorHandler } from './http/middleware/error-handler.js';
import { requestIdMiddleware } from './http/middleware/request-id.js';
import { createAuthRouter } from './http/routes/auth.routes.js';
import { createEventsRouter } from './http/routes/events.routes.js';
import { formatErrorEnvelope } from './shared/errors.js';
import type { AppLogger } from './shared/logger.js';

export interface CreateAppOptions {
  pool?: Pool;
  env?: AppEnv;
  logger?: AppLogger;
  registerRoutes?: (app: Express) => void;
}

/** Creates the Express application instance without binding a network port. */
export function createApp(options?: CreateAppOptions): Express {
  const app = express();

  app.use(requestIdMiddleware);
  app.use(express.json({ limit: '10kb' }));

  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use('/api/auth', createAuthRouter({ pool: options?.pool, env: options?.env }));

  options?.registerRoutes?.(app);

  app.use('/api/events', createEventsRouter({ pool: options?.pool, env: options?.env }));

  app.use((_req, res) => {
    const requestId = typeof res.locals.requestId === 'string' ? res.locals.requestId : 'unknown';
    res.status(404).json(formatErrorEnvelope('NOT_FOUND', 'Route not found', requestId));
  });

  app.use(createErrorHandler(options?.logger));

  return app;
}
