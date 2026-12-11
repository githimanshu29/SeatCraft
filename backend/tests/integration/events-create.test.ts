import type { Express } from 'express';
import type { Pool } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { closeDbPool, createDbPool } from '../../src/db/client.js';
import { runMigrations } from '../../src/db/migrate.js';
import { seedAdmin } from '../../src/scripts/seed-admin.js';
import { startPostgresContainer, type StartedTestPostgres } from '../helpers/pg-container.js';
import { createTestEnv } from '../helpers/test-env.js';

const validBody = {
  code: '  sc-001 ',
  name: 'Jazz Night',
  venue: 'Blue Note Hall',
  category: 'concert',
  startsAt: '2027-06-15T18:30:00+05:30',
  ticketPrice: 1499.5,
  seatsAvailable: 250,
};

describe('POST /api/events — authz, persistence & startsAt (E-02, E-03, E-08)', () => {
  let pg: StartedTestPostgres;
  let pool: Pool;
  let app: Express;
  let userToken: string;
  let adminToken: string;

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
    await pool.query('TRUNCATE bookings, events, users RESTART IDENTITY CASCADE');
    const userRes = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Regular User', email: 'user@example.com', password: 'password123' });
    userToken = userRes.body.token as string;

    await seedAdmin({
      pool,
      env: {
        ADMIN_NAME: 'Admin',
        ADMIN_EMAIL: 'admin@example.com',
        ADMIN_PASSWORD: 'admin-password-123',
      },
    });
    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@example.com', password: 'admin-password-123' });
    adminToken = adminLogin.body.token as string;
  });

  it('rejects missing token with 401 and non-admin user with 403 (E-02)', async () => {
    const anon = await request(app).post('/api/events').send(validBody);
    expect(anon.status).toBe(401);
    expect(anon.body.error.code).toBe('UNAUTHENTICATED');

    const forbidden = await request(app)
      .post('/api/events')
      .set('authorization', `Bearer ${userToken}`)
      .send(validBody);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN');
  });

  it('rejects past startsAt with 400 VALIDATION_ERROR without inserting row (E-08)', async () => {
    const pastIso = new Date(Date.now() - 60_000).toISOString();
    const res = await request(app)
      .post('/api/events')
      .set('authorization', `Bearer ${adminToken}`)
      .send({ ...validBody, startsAt: pastIso });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    const countRes = await pool.query<{ count: string }>('SELECT count(*) FROM events');
    expect(Number(countRes.rows[0]!.count)).toBe(0);
  });

  it('creates event for admin with 201 Event DTO, UTC startsAt, minor units, and open/sold_out status (E-03)', async () => {
    const openRes = await request(app)
      .post('/api/events')
      .set('authorization', `Bearer ${adminToken}`)
      .send(validBody);

    expect(openRes.status).toBe(201);
    expect(openRes.body).toEqual({
      id: expect.any(String),
      code: 'SC-001',
      name: 'Jazz Night',
      venue: 'Blue Note Hall',
      category: 'concert',
      startsAt: '2027-06-15T13:00:00.000Z',
      ticketPrice: 1499.5,
      seatsAvailable: 250,
      status: 'open',
      bookable: true,
    });

    const dbRow = await pool.query<{ ticket_price_minor: number }>(
      'SELECT ticket_price_minor FROM events WHERE id = $1',
      [openRes.body.id],
    );
    expect(dbRow.rows[0]?.ticket_price_minor).toBe(149950);

    const freeSoldOut = await request(app)
      .post('/api/events')
      .set('authorization', `Bearer ${adminToken}`)
      .send({ ...validBody, code: 'FREE-ZERO', ticketPrice: 0, seatsAvailable: 0 });
    expect(freeSoldOut.status).toBe(201);
    expect(freeSoldOut.body.status).toBe('sold_out');
    expect(freeSoldOut.body.bookable).toBe(false);
    expect(freeSoldOut.body.ticketPrice).toBe(0);
  });

  it('rejects duplicate and case-variant event code with 409 EVENT_CODE_TAKEN (E-06)', async () => {
    const first = await request(app)
      .post('/api/events')
      .set('authorization', `Bearer ${adminToken}`)
      .send({ ...validBody, code: 'SC-100' });
    expect(first.status).toBe(201);

    const dup = await request(app)
      .post('/api/events')
      .set('authorization', `Bearer ${adminToken}`)
      .send({ ...validBody, code: 'sc-100', name: 'Another Event' });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('EVENT_CODE_TAKEN');
    expect(dup.body.error.requestId).toBe(dup.headers['x-request-id']);
  });
});
