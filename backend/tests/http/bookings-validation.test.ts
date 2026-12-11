import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { createEventsRouter } from '../../src/http/routes/events.routes.js';

const EVENT_ID = '00000000-0000-4000-8000-000000000000';

describe('POST /api/events/:id/book — tickets validation matrix (B-01, BK-01)', () => {
  const app = createApp({
    registerRoutes: (router) => {
      router.use(
        '/api/events',
        createEventsRouter({ authMiddlewares: [(_req, _res, next) => next()] }),
      );
    },
  });

  it.each([
    ['missing', {}],
    ['zero', { tickets: 0 }],
    ['negative', { tickets: -1 }],
    ['float', { tickets: 1.5 }],
    ['string', { tickets: '2' }],
    ['null', { tickets: null }],
    ['boolean', { tickets: true }],
    ['array', { tickets: [] }],
    ['object', { tickets: {} }],
    ['unsafe integer (2^53)', { tickets: Number.MAX_SAFE_INTEGER + 1 }],
  ])('returns 400 VALIDATION_ERROR for %s tickets', async (_label, body) => {
    const res = await request(app).post(`/api/events/${EVENT_ID}/book`).send(body);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.requestId).toBe(res.headers['x-request-id']);
  });
});
