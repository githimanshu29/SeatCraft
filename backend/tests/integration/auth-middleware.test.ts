import type { Express } from 'express';
import jwt from 'jsonwebtoken';
import type { Pool } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { closeDbPool, createDbPool } from '../../src/db/client.js';
import { runMigrations } from '../../src/db/migrate.js';
import { createRequireAuth } from '../../src/http/middleware/require-auth.js';
import { requireRole } from '../../src/http/middleware/require-role.js';
import { startPostgresContainer, type StartedTestPostgres } from '../helpers/pg-container.js';
import { createTestEnv } from '../helpers/test-env.js';

describe('Auth & role middleware (A-10..A-15)', () => {
  let pg: StartedTestPostgres;
  let pool: Pool;
  let app: Express;
  let secret: string;

  beforeAll(async () => {
    pg = await startPostgresContainer();
    pool = createDbPool(pg.connectionUri, 10);
    await runMigrations(pool);
    const env = createTestEnv(pg.connectionUri);
    secret = env.JWT_SECRET;
    const requireAuth = createRequireAuth({ pool, env });

    app = createApp({
      pool,
      env,
      registerRoutes: (router) => {
        router.get('/test/protected', requireAuth, (_req, res) => {
          res.status(200).json({ user: res.locals.user ?? null });
        });
        router.get('/test/admin', requireAuth, requireRole('admin'), (_req, res) => {
          res.status(200).json({ ok: true });
        });
      },
    });
  }, 90_000);

  afterAll(async () => {
    await closeDbPool(pool);
    await pg?.stop();
  });

  beforeEach(async () => {
    await pool.query('TRUNCATE bookings, events, users RESTART IDENTITY CASCADE');
  });

  it('rejects missing or malformed Authorization headers with 401 UNAUTHENTICATED (A-10)', async () => {
    for (const hdr of [undefined, 'Token abc', 'Bearer ', 'Bearer a b']) {
      const req = request(app).get('/test/protected');
      if (hdr !== undefined) req.set('authorization', hdr);
      const res = await req;
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    }
  });

  it('rejects expired, wrong-secret, tampered, and alg:none tokens with 401 (A-11, A-12)', async () => {
    const { body } = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ada', email: 'ada@example.com', password: 'password123' });
    const uid = body.user.id as string;

    const expired = jwt.sign({}, secret, { algorithm: 'HS256', subject: uid, expiresIn: -10 });
    const wrongSecret = jwt.sign({}, 'other-secret-that-is-also-32-bytes-long', {
      algorithm: 'HS256',
      subject: uid,
    });
    const hs512 = jwt.sign({}, secret, { algorithm: 'HS512', subject: uid });
    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(
      JSON.stringify({ sub: uid, exp: Math.floor(Date.now() / 1000) + 3600 }),
    ).toString('base64url');
    const algNone = `${header}.${payload}.`;
    const tampered = `${(body.token as string).slice(0, -4)}xxxx`;

    for (const token of [expired, wrongSecret, hs512, algNone, tampered]) {
      const res = await request(app).get('/test/protected').set('authorization', `Bearer ${token}`);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    }
  });

  it('rejects valid token when user row was deleted (A-13)', async () => {
    const { body } = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ghost', email: 'ghost@example.com', password: 'password123' });
    await pool.query('DELETE FROM users WHERE id = $1', [body.user.id]);

    const res = await request(app)
      .get('/test/protected')
      .set('authorization', `Bearer ${body.token}`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('uses DB role against forged admin claim (A-14) and enforces requireRole admin (A-15)', async () => {
    const { body } = await request(app)
      .post('/api/auth/register')
      .send({ name: 'User', email: 'u@example.com', password: 'password123' });
    const forgedAdminToken = jwt.sign({ role: 'admin' }, secret, {
      algorithm: 'HS256',
      subject: body.user.id,
    });

    const forbidden = await request(app)
      .get('/test/admin')
      .set('authorization', `Bearer ${forgedAdminToken}`);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN');

    await pool.query(`UPDATE users SET role = 'admin' WHERE id = $1`, [body.user.id]);
    const allowed = await request(app)
      .get('/test/admin')
      .set('authorization', `Bearer ${body.token}`);
    expect(allowed.status).toBe(200);
    expect(allowed.body).toEqual({ ok: true });
  });
});
