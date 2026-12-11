import { Router, type RequestHandler, type Response } from 'express';
import type { Pool } from 'pg';
import type { AppEnv } from '../../config/env.js';
import { createEventBodySchema } from '../../modules/events/events.schema.js';
import { AppError, formatErrorEnvelope } from '../../shared/errors.js';

export interface EventsRouterDeps {
  pool?: Pool;
  env?: AppEnv;
  authMiddlewares?: RequestHandler[];
}

function getRequestId(res: Response): string {
  return typeof res.locals.requestId === 'string' ? res.locals.requestId : 'unknown';
}

/** Creates the /api/events router. */
export function createEventsRouter(deps?: EventsRouterDeps): Router {
  const router = Router();
  const guards: RequestHandler[] = deps?.authMiddlewares ?? [
    (_req, res) => {
      res
        .status(501)
        .json(formatErrorEnvelope('NOT_IMPLEMENTED', 'Not implemented', getRequestId(res)));
    },
  ];

  router.post('/', ...guards, (req, res) => {
    const parsed = createEventBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      throw AppError.fromZod(parsed.error);
    }

    res
      .status(501)
      .json(formatErrorEnvelope('NOT_IMPLEMENTED', 'Not implemented', getRequestId(res)));
  });

  return router;
}
