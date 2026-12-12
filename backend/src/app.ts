import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { Pool } from 'pg';
import type { AppEnv } from './config/env.js';
import { createErrorHandler } from './http/middleware/error-handler.js';
import { createBookingWriteRateLimiter } from './http/middleware/rate-limit.js';
import { getRequestId, requestIdMiddleware } from './http/middleware/request-id.js';
import { createAuthRouter } from './http/routes/auth.routes.js';
import { createBookingsRouter } from './http/routes/bookings.routes.js';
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
  app.set('trust proxy', options?.env?.TRUST_PROXY ?? 0);

  app.use(requestIdMiddleware);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(
    cors({
      origin: options?.env?.CORS_ORIGINS ?? [],
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Authorization', 'Content-Type', 'x-request-id'],
    }),
  );
  app.use(express.json({ limit: '10kb' }));

  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use('/api/auth', createAuthRouter({ pool: options?.pool, env: options?.env }));

  options?.registerRoutes?.(app);

  const writeRateLimiter = createBookingWriteRateLimiter(options?.env);
  app.use(
    '/api/events',
    createEventsRouter({ pool: options?.pool, env: options?.env, writeRateLimiter }),
  );
  app.use(
    '/api/bookings',
    createBookingsRouter({ pool: options?.pool, env: options?.env, writeRateLimiter }),
  );

  app.use((_req, res) => {
    res.status(404).json(formatErrorEnvelope('NOT_FOUND', 'Route not found', getRequestId(res)));
  });

  app.use(createErrorHandler(options?.logger));

  return app;
}
