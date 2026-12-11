import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { createEventsRouter } from '../../src/http/routes/events.routes.js';

describe('POST /api/events — HTTP input validation (E-01)', () => {
  const app = createApp({
    registerRoutes: (router) => {
      router.use(
        '/api/events',
        createEventsRouter({ authMiddlewares: [(_req, _res, next) => next()] }),
      );
    },
  });

  it('returns 400 VALIDATION_ERROR with field details and requestId on invalid payload', async () => {
    const res = await request(app).post('/api/events').send({
      code: 'ab',
      name: '',
      category: 'workshop',
      ticketPrice: 10.005,
      seatsAvailable: 1.5,
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.requestId).toBe(res.headers['x-request-id']);
    expect(res.body.error.details.length).toBeGreaterThanOrEqual(4);
  });
});
