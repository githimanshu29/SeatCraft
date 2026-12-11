import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { createEventsRouter } from '../../src/http/routes/events.routes.js';

describe('GET /api/events/search — validation & route precedence (S-04..S-06, S-11)', () => {
  const app = createApp({
    registerRoutes: (router) => {
      router.use(
        '/api/events',
        createEventsRouter({ authMiddlewares: [(_req, _res, next) => next()] }),
      );
    },
  });

  it('rejects inverted range with 400 VALIDATION_ERROR and does not shadow /search with /:id', async () => {
    const badRange = await request(app).get('/api/events/search?minPrice=500&maxPrice=100');
    expect(badRange.status).toBe(400);
    expect(badRange.body.error.code).toBe('VALIDATION_ERROR');
    expect(badRange.body.error.requestId).toBe(badRange.headers['x-request-id']);

    const validUnwired = await request(app).get('/api/events/search?name=jazz');
    expect(validUnwired.status).toBe(501);
  });
});
