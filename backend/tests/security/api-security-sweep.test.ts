import type { Express } from 'express';
import jwt from 'jsonwebtoken';
import type { Pool } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { closeDbPool, createDbPool } from '../../src/db/client.js';
import { runMigrations } from '../../src/db/migrate.js';
import { seedAdmin } from '../../src/scripts/seed-admin.js';
import { startPostgresContainer, type StartedTestPostgres } from '../helpers/pg-container.js';
import { createTestEnv } from '../helpers/test-env.js';

describe('API security sweep against live PostgreSQL (M8.1 HARDEN)', () => {
  let pg: StartedTestPostgres;
  let pool: Pool;
  let app: Express;
  let testEnv: ReturnType<typeof createTestEnv>;

  beforeAll(async () => {
    pg = await startPostgresContainer();
    pool = createDbPool(pg.connectionUri, 10);
    await runMigrations(pool);
    testEnv = createTestEnv(pg.connectionUri, { AUTH_RATE_LIMIT_MAX: 0 });
    app = createApp({ pool, env: testEnv });
  }, 90_000);

  afterAll(async () => {
    await closeDbPool(pool);
    await pg?.stop();
  });

  beforeEach(async () => {
    await pool.query('TRUNCATE bookings, events, users RESTART IDENTITY CASCADE');
  });

  async function seedUserAndAdmin() {
    const u1Res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'User One', email: 'u1@example.com', password: 'password123' });
    const u2Res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'User Two', email: 'u2@example.com', password: 'password123' });
    const admin = await seedAdmin({
      pool,
      env: {
        ADMIN_NAME: 'Admin',
        ADMIN_EMAIL: 'admin@seatcraft.local',
        ADMIN_PASSWORD: 'AdminPassword123!',
      },
    });
    const admRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@seatcraft.local', password: 'AdminPassword123!' });
    return {
      u1: { id: u1Res.body.user.id as string, token: u1Res.body.token as string },
      u2: { id: u2Res.body.user.id as string, token: u2Res.body.token as string },
      admin: { id: admin.id, token: admRes.body.token as string },
    };
  }

  it('blocks mass assignment across register, event update, and ticket booking (AU-03, EV-08, BK-12)', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Mallory',
      email: 'mallory@example.com',
      password: 'password123',
      role: 'admin',
      isAdmin: true,
      id: '00000000-0000-4000-8000-000000000099',
    });
    expect(reg.status).toBe(201);
    expect(reg.body.user.role).toBe('user');
    expect(reg.body.user.passwordHash).toBeUndefined();

    const { u1, admin } = await seedUserAndAdmin();
    const evRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        code: 'SEC-01',
        name: 'Security Concert',
        venue: 'Hall A',
        category: 'concert',
        startsAt: '2027-06-15T18:00:00+05:30',
        ticketPrice: 500,
        seatsAvailable: 50,
      });
    const eventId = evRes.body.id as string;

    const putRes = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        name: 'Renamed Concert',
        seatsAvailable: 9999,
        id: '00000000-0000-4000-8000-000000000099',
      });
    expect(putRes.status).toBe(200);
    expect(putRes.body.seatsAvailable).toBe(50);
    expect(putRes.body.id).toBe(eventId);

    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${u1.token}`)
      .send({
        tickets: 2,
        userId: admin.id,
        status: 'cancelled',
        unitPrice: 0,
        totalPrice: 0,
      });
    expect(bookRes.status).toBe(201);
    expect(bookRes.body.status).toBe('confirmed');
    expect(bookRes.body.unitPrice).toBe(500);
    expect(bookRes.body.totalPrice).toBe(1000);

    const dbBook = await pool.query('SELECT user_id FROM bookings WHERE id = $1', [
      bookRes.body.id,
    ]);
    expect(dbBook.rows[0]?.user_id).toBe(u1.id);
  });

  it('rejects oversized bodies, malformed JSON, and oversized passwords (AU-04, AU-15)', async () => {
    const bigPayload = { name: 'a'.repeat(12_000) };
    const tooLarge = await request(app).post('/api/auth/register').send(bigPayload);
    expect(tooLarge.status).toBe(413);
    expect(tooLarge.body.error.code).toBe('PAYLOAD_TOO_LARGE');

    const badJson = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"broken":');
    expect(badJson.status).toBe(400);
    expect(badJson.body.error.code).toBe('VALIDATION_ERROR');

    const longPwd = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Long', email: 'long@example.com', password: 'x'.repeat(130) });
    expect(longPwd.status).toBe(400);
    expect(longPwd.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects forged/alg-none/wrong-secret JWTs with 401 and forged role claims with 403 (AU-10, AU-12, EV-01)', async () => {
    const { u1 } = await seedUserAndAdmin();

    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(JSON.stringify({ sub: u1.id })).toString('base64url');
    const algNoneToken = `${header}.${payload}.`;
    const hs512Token = jwt.sign({ sub: u1.id }, testEnv.JWT_SECRET, { algorithm: 'HS512' });
    const wrongSecret = jwt.sign({ sub: u1.id }, 'another-secret-that-must-fail-32bytes', {
      algorithm: 'HS256',
    });
    const noSub = jwt.sign({}, testEnv.JWT_SECRET, { algorithm: 'HS256' });

    for (const bad of [algNoneToken, hs512Token, wrongSecret, noSub, 'malformed.jwt']) {
      const r = await request(app).get('/api/events').set('Authorization', `Bearer ${bad}`);
      expect(r.status).toBe(401);
      expect(r.body.error.code).toBe('UNAUTHENTICATED');
    }

    const forgedAdminClaim = jwt.sign({ sub: u1.id, role: 'admin' }, testEnv.JWT_SECRET, {
      algorithm: 'HS256',
    });
    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${forgedAdminClaim}`)
      .send({
        code: 'HACK-1',
        name: 'Forged',
        venue: 'Hall',
        category: 'concert',
        startsAt: '2027-06-15T18:00:00+05:30',
        ticketPrice: 100,
        seatsAvailable: 10,
      });
    expect(createRes.status).toBe(403);
    expect(createRes.body.error.code).toBe('FORBIDDEN');
  });

  it('prevents SQL/ILIKE injection, user enumeration, and cross-user booking access (AU-07, SE-01, BK-13, CN-02)', async () => {
    const { u1, u2, admin } = await seedUserAndAdmin();

    const badPass = await request(app)
      .post('/api/auth/login')
      .send({ email: 'u1@example.com', password: 'wrongpassword' });
    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'wrongpassword' });
    expect(badPass.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(badPass.body.error.code).toBe(unknownEmail.body.error.code);
    expect(badPass.body.error.message).toBe(unknownEmail.body.error.message);

    const evRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        code: 'SQL-01',
        name: '100% Pure_Jazz',
        venue: 'Safe\\Hall',
        category: 'concert',
        startsAt: '2027-06-15T18:00:00+05:30',
        ticketPrice: 200,
        seatsAvailable: 20,
      });
    const eventId = evRes.body.id as string;

    const dropTry = await request(app)
      .get('/api/events/search')
      .set('Authorization', `Bearer ${u1.token}`)
      .query({ name: "'; DROP TABLE events;--" });
    expect(dropTry.status).toBe(200);
    expect(dropTry.body.data).toEqual([]);

    const wildcardTry = await request(app)
      .get('/api/events/search')
      .set('Authorization', `Bearer ${u1.token}`)
      .query({ name: '100% Pure_Jazz' });
    expect(wildcardTry.status).toBe(200);
    expect(wildcardTry.body.data).toHaveLength(1);

    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${u1.token}`)
      .send({ tickets: 1 });
    const bookingId = bookRes.body.id as string;

    const u2Bookings = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${u2.token}`);
    expect(u2Bookings.status).toBe(200);
    expect(u2Bookings.body.data).toEqual([]);

    const u2Cancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${u2.token}`);
    expect(u2Cancel.status).toBe(403);
    expect(u2Cancel.body.error.code).toBe('FORBIDDEN');
  });
});
