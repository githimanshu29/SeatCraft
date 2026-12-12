import { Router, type RequestHandler } from 'express';
import type { Pool } from 'pg';
import type { AppEnv } from '../../config/env.js';
import { createBookingsRepository } from '../../modules/bookings/bookings.repository.js';
import { bookTicketsBodySchema } from '../../modules/bookings/bookings.schema.js';
import { createBookingsService } from '../../modules/bookings/bookings.service.js';
import { createEventsRepository } from '../../modules/events/events.repository.js';
import {
  addSeatsBodySchema,
  createEventBodySchema,
  eventIdParamSchema,
  searchEventsQuerySchema,
  updateEventBodySchema,
} from '../../modules/events/events.schema.js';
import { createEventsService } from '../../modules/events/events.service.js';
import { AppError, formatErrorEnvelope } from '../../shared/errors.js';
import { paginationQuerySchema } from '../../shared/pagination.js';
import { getRequestId } from '../middleware/request-id.js';
import { createBookingWriteRateLimiter } from '../middleware/rate-limit.js';
import { createRequireAuth } from '../middleware/require-auth.js';
import { requireRole } from '../middleware/require-role.js';

export interface EventsRouterDeps {
  pool?: Pool;
  env?: AppEnv;
  authMiddlewares?: RequestHandler[];
  writeRateLimiter?: RequestHandler;
}

function parseEventId(idParam: unknown): string {
  const parsed = eventIdParamSchema.safeParse({ id: idParam });
  if (!parsed.success) {
    throw AppError.fromZod(parsed.error);
  }
  return parsed.data.id;
}

/** Creates the /api/events router. */
export function createEventsRouter(deps?: EventsRouterDeps): Router {
  const router = Router();
  const eventsService =
    deps?.pool && deps?.env ? createEventsService(createEventsRepository(deps.pool)) : null;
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

  const adminGuards: RequestHandler[] =
    deps?.authMiddlewares ??
    (deps?.pool && deps?.env ? [...userGuards, requireRole('admin')] : [failClosed]);
  const writeRateLimiter = deps?.writeRateLimiter ?? createBookingWriteRateLimiter(deps?.env);

  router.get('/', ...userGuards, async (req, res) => {
    const queryParsed = paginationQuerySchema.safeParse(req.query);
    if (!queryParsed.success) {
      throw AppError.fromZod(queryParsed.error);
    }

    if (!eventsService) {
      failClosed(req, res, () => undefined);
      return;
    }

    const result = await eventsService.listUpcomingEvents(queryParsed.data);
    res.status(200).json(result);
  });

  router.get('/search', ...userGuards, async (req, res) => {
    const queryParsed = searchEventsQuerySchema.safeParse(req.query);
    if (!queryParsed.success) {
      throw AppError.fromZod(queryParsed.error);
    }

    if (!eventsService) {
      failClosed(req, res, () => undefined);
      return;
    }

    const result = await eventsService.searchEvents(queryParsed.data);
    res.status(200).json(result);
  });

  router.post('/', ...adminGuards, async (req, res) => {
    const parsed = createEventBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      throw AppError.fromZod(parsed.error);
    }

    if (!eventsService) {
      failClosed(req, res, () => undefined);
      return;
    }

    const created = await eventsService.createEvent(parsed.data);
    res.status(201).json(created);
  });

  router.put('/:id', ...adminGuards, async (req, res) => {
    const id = parseEventId(req.params.id);
    const bodyParsed = updateEventBodySchema.safeParse(req.body ?? {});
    if (!bodyParsed.success) {
      throw AppError.fromZod(bodyParsed.error);
    }

    if (!eventsService) {
      failClosed(req, res, () => undefined);
      return;
    }

    const updated = await eventsService.updateEvent(id, bodyParsed.data);
    res.status(200).json(updated);
  });

  router.post('/:id/add-seats', ...adminGuards, async (req, res) => {
    const id = parseEventId(req.params.id);
    const bodyParsed = addSeatsBodySchema.safeParse(req.body ?? {});
    if (!bodyParsed.success) {
      throw AppError.fromZod(bodyParsed.error);
    }

    if (!eventsService) {
      failClosed(req, res, () => undefined);
      return;
    }

    const updated = await eventsService.addSeats(id, bodyParsed.data);
    res.status(200).json(updated);
  });

  router.post('/:id/book', ...userGuards, writeRateLimiter, async (req, res) => {
    const id = parseEventId(req.params.id);
    const bodyParsed = bookTicketsBodySchema.safeParse(req.body ?? {});
    if (!bodyParsed.success) {
      throw AppError.fromZod(bodyParsed.error);
    }

    if (!bookingsService || !res.locals.user) {
      failClosed(req, res, () => undefined);
      return;
    }

    const booking = await bookingsService.createBooking(res.locals.user.id, id, bodyParsed.data);
    res.status(201).json(booking);
  });

  router.delete('/:id', ...adminGuards, async (req, res) => {
    const id = parseEventId(req.params.id);
    if (!eventsService) {
      failClosed(req, res, () => undefined);
      return;
    }

    await eventsService.deleteEvent(id);
    res.status(204).send();
  });

  return router;
}
