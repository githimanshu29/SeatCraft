import { Router, type RequestHandler } from 'express';
import type { Pool } from 'pg';
import type { AppEnv } from '../../config/env.js';
import { formatErrorEnvelope } from '../../shared/errors.js';

export interface EventsRouterDeps {
  pool?: Pool;
  env?: AppEnv;
  authMiddlewares?: RequestHandler[];
}

/** Compile-only stub for Slice E-01 RED. */
export function createEventsRouter(deps?: EventsRouterDeps): Router {
  const router = Router();
  const guards = deps?.authMiddlewares ?? [];

  router.post('/', ...guards, (_req, res) => {
    const requestId = typeof res.locals.requestId === 'string' ? res.locals.requestId : 'unknown';
    res.status(501).json(formatErrorEnvelope('NOT_IMPLEMENTED', 'Not implemented', requestId));
  });

  return router;
}
