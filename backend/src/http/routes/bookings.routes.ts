import { Router, type RequestHandler } from 'express';
import type { Pool } from 'pg';
import type { AppEnv } from '../../config/env.js';
import { formatErrorEnvelope } from '../../shared/errors.js';
import { createRequireAuth } from '../middleware/require-auth.js';
import { getRequestId } from '../middleware/request-id.js';

export interface BookingsRouterDeps {
  pool?: Pool;
  env?: AppEnv;
  authMiddlewares?: RequestHandler[];
}

/** Creates the /api/bookings router. */
export function createBookingsRouter(deps?: BookingsRouterDeps): Router {
  const router = Router();

  const failClosed: RequestHandler = (_req, res) => {
    res
      .status(501)
      .json(formatErrorEnvelope('NOT_IMPLEMENTED', 'Not implemented', getRequestId(res)));
  };

  const userGuards: RequestHandler[] =
    deps?.authMiddlewares ??
    (deps?.pool && deps?.env
      ? [createRequireAuth({ pool: deps.pool, env: deps.env })]
      : [failClosed]);

  router.get('/me', ...userGuards, failClosed);

  return router;
}
