import type { RequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { createBookingsRouter } from '../../src/http/routes/bookings.routes.js';
import { createEventsRouter } from '../../src/http/routes/events.routes.js';
import { createTestEnv } from '../helpers/test-env.js';

const TARGET_ID = '00000000-0000-4000-8000-000000000000';

function createHeaderUserMiddleware(): RequestHandler {
  return (req, res, next) => {
    const userId = req.header('x-test-user-id') ?? 'user-1';
    res.locals.user = {
      id: userId,
      name: `User ${userId}`,
      email: `${userId}@example.com`,
      role: 'user',
    };
    next();
  };
}

function createRateLimitedApp(bookingRateLimitMax: number) {
  const env = createTestEnv('postgresql://localhost:5432/unused', {
    BOOKING_RATE_LIMIT_MAX: bookingRateLimitMax,
  });
  const authMiddleware = createHeaderUserMiddleware();

  return createApp({
    env,
    registerRoutes: (router) => {
      router.use('/api/events', createEventsRouter({ env, authMiddlewares: [authMiddleware] }));
      router.use('/api/bookings', createBookingsRouter({ env, authMiddlewares: [authMiddleware] }));
    },
  });
}

describe('Authenticated booking & cancellation per-user rate limiting (T5)', () => {
  it('returns 429 RATE_LIMITED on (N+1)th POST /api/events/:id/book for same user while another user succeeds', async () => {
    const app = createRateLimitedApp(2);

    for (let i = 0; i < 2; i += 1) {
      const res = await request(app)
        .post(`/api/events/${TARGET_ID}/book`)
        .set('x-test-user-id', 'user-alpha')
        .send({ tickets: 1 });
      expect(res.status).not.toBe(429);
    }

    const blocked = await request(app)
      .post(`/api/events/${TARGET_ID}/book`)
      .set('x-test-user-id', 'user-alpha')
      .send({ tickets: 1 });

    expect(blocked.status).toBe(429);
    expect(blocked.body).toEqual({
      error: {
        code: 'RATE_LIMITED',
        message: expect.any(String),
        requestId: blocked.headers['x-request-id'],
      },
    });

    const otherUser = await request(app)
      .post(`/api/events/${TARGET_ID}/book`)
      .set('x-test-user-id', 'user-beta')
      .send({ tickets: 1 });
    expect(otherUser.status).not.toBe(429);
  });

  it('returns 429 RATE_LIMITED on (N+1)th POST /api/bookings/:id/cancel for same user while another user succeeds', async () => {
    const app = createRateLimitedApp(2);

    for (let i = 0; i < 2; i += 1) {
      const res = await request(app)
        .post(`/api/bookings/${TARGET_ID}/cancel`)
        .set('x-test-user-id', 'user-gamma');
      expect(res.status).not.toBe(429);
    }

    const blocked = await request(app)
      .post(`/api/bookings/${TARGET_ID}/cancel`)
      .set('x-test-user-id', 'user-gamma');

    expect(blocked.status).toBe(429);
    expect(blocked.body).toEqual({
      error: {
        code: 'RATE_LIMITED',
        message: expect.any(String),
        requestId: blocked.headers['x-request-id'],
      },
    });

    const otherUser = await request(app)
      .post(`/api/bookings/${TARGET_ID}/cancel`)
      .set('x-test-user-id', 'user-delta');
    expect(otherUser.status).not.toBe(429);
  });

  it('keys per authenticated user id regardless of X-Forwarded-For spoofing', async () => {
    const app = createRateLimitedApp(1);

    const first = await request(app)
      .post(`/api/events/${TARGET_ID}/book`)
      .set('x-test-user-id', 'user-spoof')
      .set('X-Forwarded-For', '198.51.100.1')
      .send({ tickets: 1 });
    expect(first.status).not.toBe(429);

    const secondWithDifferentIp = await request(app)
      .post(`/api/events/${TARGET_ID}/book`)
      .set('x-test-user-id', 'user-spoof')
      .set('X-Forwarded-For', '198.51.100.2')
      .send({ tickets: 1 });
    expect(secondWithDifferentIp.status).toBe(429);
  });

  it('disables write throttling when BOOKING_RATE_LIMIT_MAX is 0', async () => {
    const app = createRateLimitedApp(0);

    for (let i = 0; i < 5; i += 1) {
      const res = await request(app)
        .post(`/api/events/${TARGET_ID}/book`)
        .set('x-test-user-id', 'user-unlimited')
        .send({ tickets: 1 });
      expect(res.status).not.toBe(429);
    }
  });
});
