import { Router, type RequestHandler } from 'express';
import type { Pool } from 'pg';
import type { AppEnv } from '../../config/env.js';
import { createBookingsRepository } from '../../modules/bookings/bookings.repository.js';
import { bookingIdParamSchema } from '../../modules/bookings/bookings.schema.js';
import { createBookingsService } from '../../modules/bookings/bookings.service.js';
import { AppError, formatErrorEnvelope } from '../../shared/errors.js';
import { paginationQuerySchema } from '../../shared/pagination.js';
import { createBookingWriteRateLimiter } from '../middleware/rate-limit.js';
import { createRequireAuth } from '../middleware/require-auth.js';
import { getRequestId } from '../middleware/request-id.js';

export interface BookingsRouterDeps {
  pool?: Pool;
  env?: AppEnv;
  authMiddlewares?: RequestHandler[];
  writeRateLimiter?: RequestHandler;
}

/** Creates the /api/bookings router. */
export function createBookingsRouter(deps?: BookingsRouterDeps): Router {
  const router = Router();
  const bookingsService =
    deps?.pool && deps?.env ? createBookingsService(createBookingsRepository(deps.pool)) : null;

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
  const writeRateLimiter = deps?.writeRateLimiter ?? createBookingWriteRateLimiter(deps?.env);

  router.get('/me', ...userGuards, async (req, res) => {
    const queryParsed = paginationQuerySchema.safeParse(req.query);
    if (!queryParsed.success) {
      throw AppError.fromZod(queryParsed.error);
    }

    if (!bookingsService || !res.locals.user) {
      failClosed(req, res, () => undefined);
      return;
    }

    const result = await bookingsService.listUserBookings(res.locals.user.id, queryParsed.data);
    res.status(200).json(result);
  });

  router.post('/:id/cancel', ...userGuards, writeRateLimiter, async (req, res) => {
    const paramParsed = bookingIdParamSchema.safeParse({ id: req.params.id });
    if (!paramParsed.success) {
      throw AppError.fromZod(paramParsed.error);
    }

    if (!bookingsService || !res.locals.user) {
      failClosed(req, res, () => undefined);
      return;
    }

    const cancelled = await bookingsService.cancelBooking(res.locals.user.id, paramParsed.data.id);
    res.status(200).json(cancelled);
  });

  return router;
}
