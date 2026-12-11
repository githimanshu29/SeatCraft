import { Router, type RequestHandler, type Response } from 'express';
import type { Pool } from 'pg';
import type { AppEnv } from '../../config/env.js';
import { createEventsRepository } from '../../modules/events/events.repository.js';
import { createEventBodySchema } from '../../modules/events/events.schema.js';
import { createEventsService } from '../../modules/events/events.service.js';
import { AppError, formatErrorEnvelope } from '../../shared/errors.js';
import { createRequireAuth } from '../middleware/require-auth.js';
import { requireRole } from '../middleware/require-role.js';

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
  const eventsService =
    deps?.pool && deps?.env ? createEventsService(createEventsRepository(deps.pool)) : null;

  const adminGuards: RequestHandler[] =
    deps?.authMiddlewares ??
    (deps?.pool && deps?.env
      ? [createRequireAuth({ pool: deps.pool, env: deps.env }), requireRole('admin')]
      : [
          (_req, res) => {
            res
              .status(501)
              .json(formatErrorEnvelope('NOT_IMPLEMENTED', 'Not implemented', getRequestId(res)));
          },
        ]);

  router.post('/', ...adminGuards, async (req, res) => {
    const parsed = createEventBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      throw AppError.fromZod(parsed.error);
    }

    if (!eventsService) {
      res
        .status(501)
        .json(formatErrorEnvelope('NOT_IMPLEMENTED', 'Not implemented', getRequestId(res)));
      return;
    }

    const created = await eventsService.createEvent(parsed.data);
    res.status(201).json(created);
  });

  return router;
}
