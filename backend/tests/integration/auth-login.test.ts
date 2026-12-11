import type { Express } from 'express';
import jwt from 'jsonwebtoken';
import type { Pool } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { closeDbPool, createDbPool } from '../../src/db/client.js';
import { runMigrations } from '../../src/db/migrate.js';
import * as passwordModule from '../../src/modules/auth/password.js';
import { startPostgresContainer, type StartedTestPostgres } from '../helpers/pg-container.js';
import { createTestEnv } from '../helpers/test-env.js';

describe('POST /api/auth/login — auth & JWT claims (A-07..A-09)', () => {
  let pg: StartedTestPostgres;
  let pool: Pool;
  let app: Express;
  const env = createTestEnv('postgresql://seatcraft:seatcraft@localhost:5432/seatcraft');

  beforeAll(async () => {
    pg = await startPostgresContainer();
    pool = createDbPool(pg.connectionUri, 10);
    await runMigrations(pool);
    app = createApp({ pool, env: createTestEnv(pg.connectionUri) });
  }, 90_000);

  afterAll(async () => {
    await closeDbPool(pool);
    await pg?.stop();
  });

  beforeEach(async () => {
    vi.restoreAllMocks();
    await pool.query('TRUNCATE bookings, events, users RESTART IDENTITY CASCADE');
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ada', email: 'ada@example.com', password: 'correct-horse-battery' });
  });

  it('returns 400 VALIDATION_ERROR on malformed login payload', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'bad', password: '' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('logs in case-insensitively and returns 200 user + HS256 JWT with sub and ~1h exp (A-08, A-09)', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ADA@Example.com', password: 'correct-horse-battery' });

    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({
      id: expect.any(String),
      name: 'Ada',
      email: 'ada@example.com',
      role: 'user',
    });
    expect(res.body.user.passwordHash).toBeUndefined();

    const decoded = jwt.verify(res.body.token, env.JWT_SECRET, {
      algorithms: ['HS256'],
      complete: true,
    }) as jwt.Jwt & { payload: jwt.JwtPayload };

    expect(decoded.header.alg).toBe('HS256');
    expect(decoded.payload.sub).toBe(res.body.user.id);
    expect(decoded.payload.exp! - decoded.payload.iat!).toBe(3600);
  });

  it('returns identical 401 INVALID_CREDENTIALS and executes dummy verify for unknown email (A-07)', async () => {
    const verifySpy = vi.spyOn(passwordModule, 'verifyPassword');

    const unknownRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'some-password' });
    expect(verifySpy).toHaveBeenCalledTimes(1);

    const wrongPassRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ada@example.com', password: 'wrong-password' });

    expect(unknownRes.status).toBe(401);
    expect(wrongPassRes.status).toBe(401);
    expect(unknownRes.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(wrongPassRes.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(unknownRes.body.error.message).toBe(wrongPassRes.body.error.message);
  });
});
