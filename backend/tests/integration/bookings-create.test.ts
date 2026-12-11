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

describe('POST /api/events/:id/book — auth, lookup & transactional create (B-02, B-03)', () => {
  let pg: StartedTestPostgres;
  let pool: Pool;
  let app: Express;
  let userToken: string;
  let userId: string;
  let eventId: string;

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
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Booker', email: 'booker@example.com', password: 'password123' });
    userToken = reg.body.token as string;
    userId = reg.body.user.id as string;

    const inserted = await pool.query<{ id: string }>(
      `INSERT INTO events (code, name, venue, category, starts_at, ticket_price_minor, seats_available)
       VALUES ('SC-BKG-1', 'Acoustic Night', 'Studio Arena', 'concert', '2027-09-15T19:00:00Z', 49999, 10)
       RETURNING id`,
    );
    eventId = inserted.rows[0]!.id;
  });

  it('requires auth, validates UUID param, and returns 404 for unknown event (B-02)', async () => {
    expect(
      (await request(app).post(`/api/events/${eventId}/book`).send({ tickets: 1 })).status,
    ).toBe(401);

    const badId = await request(app)
      .post('/api/events/not-a-uuid/book')
      .set('authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(badId.status).toBe(400);
    expect(badId.body.error.code).toBe('VALIDATION_ERROR');

    const missing = await request(app)
      .post('/api/events/00000000-0000-4000-8000-000000000000/book')
      .set('authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('NOT_FOUND');
  });

  it('books tickets atomically, decreases seats, and stores price snapshot (B-03)', async () => {
    const res = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      eventId,
      eventName: 'Acoustic Night',
      eventVenue: 'Studio Arena',
      eventStartsAt: '2027-09-15T19:00:00.000Z',
      tickets: 3,
      unitPrice: 499.99,
      totalPrice: 1499.97,
      status: 'confirmed',
      cancelledAt: null,
      canCancel: true,
    });
    expect(typeof res.body.id).toBe('string');
    expect(typeof res.body.bookedAt).toBe('string');

    const evt = await pool.query<{ seats_available: number }>(
      'SELECT seats_available FROM events WHERE id = $1',
      [eventId],
    );
    expect(evt.rows[0]?.seats_available).toBe(7);

    const bkg = await pool.query<{
      unit_price_minor: number;
      total_price_minor: string;
      user_id: string;
    }>('SELECT user_id, unit_price_minor, total_price_minor FROM bookings WHERE id = $1', [
      res.body.id,
    ]);
    expect(bkg.rows[0]).toMatchObject({
      user_id: userId,
      unit_price_minor: 49999,
      total_price_minor: '149997',
    });
  });

  it('rejects > available with 409 and allows booking exact remaining seats to 0 (B-04, B-05)', async () => {
    const over = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('authorization', `Bearer ${userToken}`)
      .send({ tickets: 11 });
    expect(over.status).toBe(409);
    expect(over.body.error.code).toBe('INSUFFICIENT_SEATS');

    const exact = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('authorization', `Bearer ${userToken}`)
      .send({ tickets: 10 });
    expect(exact.status).toBe(201);

    const afterZero = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(afterZero.status).toBe(409);
    expect(afterZero.body.error.code).toBe('INSUFFICIENT_SEATS');

    const evt = await pool.query<{ seats_available: number }>(
      'SELECT seats_available FROM events WHERE id = $1',
      [eventId],
    );
    expect(evt.rows[0]?.seats_available).toBe(0);
  });

  it('rejects started event with 409 EVENT_STARTED even if seats are 0 (B-06)', async () => {
    const past = await pool.query<{ id: string }>(
      `INSERT INTO events (code, name, venue, category, starts_at, ticket_price_minor, seats_available)
       VALUES ('SC-PAST-BKG', 'Past Concert', 'Old Hall', 'concert', '2020-01-01T18:00:00Z', 50000, 0)
       RETURNING id`,
    );

    const res = await request(app)
      .post(`/api/events/${past.rows[0]!.id}/book`)
      .set('authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_STARTED');
  });

  it('preserves historical booking price snapshot after event price update and lets admin book (B-07, B-14)', async () => {
    const first = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    expect(first.status).toBe(201);

    await seedAdmin({
      pool,
      env: {
        ADMIN_NAME: 'Admin',
        ADMIN_EMAIL: 'admin@example.com',
        ADMIN_PASSWORD: 'admin-password-123',
      },
    });
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@example.com', password: 'admin-password-123' });
    const adminToken = login.body.token as string;

    const updated = await request(app)
      .put(`/api/events/${eventId}`)
      .set('authorization', `Bearer ${adminToken}`)
      .send({ ticketPrice: 750 });
    expect(updated.status).toBe(200);

    const second = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('authorization', `Bearer ${adminToken}`)
      .send({ tickets: 2 });
    expect(second.status).toBe(201);
    expect(second.body).toMatchObject({ unitPrice: 750, totalPrice: 1500 });

    const firstRow = await pool.query<{ unit_price_minor: number; total_price_minor: string }>(
      'SELECT unit_price_minor, total_price_minor FROM bookings WHERE id = $1',
      [first.body.id],
    );
    expect(firstRow.rows[0]).toEqual({ unit_price_minor: 49999, total_price_minor: '99998' });
  });
});
