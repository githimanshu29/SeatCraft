import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { createTestEnv } from '../helpers/test-env.js';

describe('/api/auth rate limiting (A-17, C-01)', () => {
  it('returns 429 RATE_LIMITED with error envelope on 11th request when max is 10', async () => {
    const app = createApp({
      env: createTestEnv('postgresql://localhost:5432/unused', { AUTH_RATE_LIMIT_MAX: 10 }),
    });

    for (let i = 0; i < 10; i += 1) {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'user@example.com', password: 'wrong-password' });
      expect(res.status).not.toBe(429);
    }

    const blocked = await request(app)
      .post('/api/auth/login')
      .send({ email: 'user@example.com', password: 'wrong-password' });

    expect(blocked.status).toBe(429);
    expect(blocked.body).toEqual({
      error: {
        code: 'RATE_LIMITED',
        message: expect.any(String),
        requestId: blocked.headers['x-request-id'],
      },
    });
  });

  it('disables rate limiting when AUTH_RATE_LIMIT_MAX is 0', async () => {
    const app = createApp({
      env: createTestEnv('postgresql://localhost:5432/unused', { AUTH_RATE_LIMIT_MAX: 0 }),
    });

    for (let i = 0; i < 12; i += 1) {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'user@example.com', password: 'wrong-password' });
      expect(res.status).not.toBe(429);
    }
  });

  it('gives distinct X-Forwarded-For clients separate buckets when TRUST_PROXY=1', async () => {
    const app = createApp({
      env: createTestEnv('postgresql://localhost:5432/unused', {
        AUTH_RATE_LIMIT_MAX: 1,
        TRUST_PROXY: 1,
      }),
    });

    const firstClient = await request(app)
      .post('/api/auth/login')
      .set('X-Forwarded-For', '203.0.113.10')
      .send({ email: 'user@example.com', password: 'wrong-password' });
    expect(firstClient.status).not.toBe(429);

    const firstClientBlocked = await request(app)
      .post('/api/auth/login')
      .set('X-Forwarded-For', '203.0.113.10')
      .send({ email: 'user@example.com', password: 'wrong-password' });
    expect(firstClientBlocked.status).toBe(429);

    const secondClient = await request(app)
      .post('/api/auth/login')
      .set('X-Forwarded-For', '203.0.113.11')
      .send({ email: 'user@example.com', password: 'wrong-password' });
    expect(secondClient.status).not.toBe(429);
  });

  it('ignores X-Forwarded-For spoofing when TRUST_PROXY=0', async () => {
    const app = createApp({
      env: createTestEnv('postgresql://localhost:5432/unused', {
        AUTH_RATE_LIMIT_MAX: 1,
        TRUST_PROXY: 0,
      }),
    });

    const firstAttempt = await request(app)
      .post('/api/auth/login')
      .set('X-Forwarded-For', '203.0.113.20')
      .send({ email: 'user@example.com', password: 'wrong-password' });
    expect(firstAttempt.status).not.toBe(429);

    const spoofedAttempt = await request(app)
      .post('/api/auth/login')
      .set('X-Forwarded-For', '203.0.113.21')
      .send({ email: 'user@example.com', password: 'wrong-password' });
    expect(spoofedAttempt.status).toBe(429);
    expect(spoofedAttempt.body).toEqual({
      error: {
        code: 'RATE_LIMITED',
        message: expect.any(String),
        requestId: spoofedAttempt.headers['x-request-id'],
      },
    });
  });
});
