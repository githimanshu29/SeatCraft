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

describe('POST /api/events/:id/book — concurrency & contention races (B-09, B-10, EV-11)', () => {
  let pg: StartedTestPostgres;
  let pool: Pool;
  let app: Express;
  let userToken: string;
  let adminToken: string;

  beforeAll(async () => {
    pg = await startPostgresContainer();
    pool = createDbPool(pg.connectionUri, 20);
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
      .send({ name: 'Racer', email: 'racer@example.com', password: 'password123' });
    userToken = reg.body.token as string;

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
    adminToken = login.body.token as string;
  });

  async function seedEvent(code: string, seats: number): Promise<string> {
    const res = await request(app)
      .post('/api/events')
      .set('authorization', `Bearer ${adminToken}`)
      .send({
        code,
        name: 'Race Show',
        venue: 'Arena',
        category: 'concert',
        startsAt: '2027-10-01T18:00:00Z',
        ticketPrice: 100,
        seatsAvailable: seats,
      });
    return res.body.id as string;
  }

  it('allows exact 10x201 and 40x409 for 50 parallel 1-ticket bookings vs 10 seats (B-09, BK-04)', async () => {
    const eventId = await seedEvent('SC-BKG-50', 10);

    const responses = await Promise.all(
      Array.from({ length: 50 }, () =>
        request(app)
          .post(`/api/events/${eventId}/book`)
          .set('authorization', `Bearer ${userToken}`)
          .send({ tickets: 1 }),
      ),
    );

    expect(responses.filter((r) => r.status === 201)).toHaveLength(10);
    expect(responses.filter((r) => r.status === 409)).toHaveLength(40);
    expect(responses.filter((r) => r.status >= 500)).toHaveLength(0);

    const seats = await pool.query<{ seats_available: number }>(
      'SELECT seats_available FROM events WHERE id = $1',
      [eventId],
    );
    expect(seats.rows[0]?.seats_available).toBe(0);

    const booked = await pool.query<{ total: string; rows: string }>(
      "SELECT COUNT(*) AS rows, COALESCE(SUM(tickets), 0) AS total FROM bookings WHERE event_id = $1 AND status = 'confirmed'",
      [eventId],
    );
    expect(booked.rows[0]).toEqual({ rows: '10', total: '10' });
  });

  it('allows exact 3x201 and 27x409 leaving 1 seat for 30 parallel 3-ticket bookings vs 10 seats (B-10, BK-05)', async () => {
    const eventId = await seedEvent('SC-BKG-30', 10);

    const responses = await Promise.all(
      Array.from({ length: 30 }, () =>
        request(app)
          .post(`/api/events/${eventId}/book`)
          .set('authorization', `Bearer ${userToken}`)
          .send({ tickets: 3 }),
      ),
    );

    expect(responses.filter((r) => r.status === 201)).toHaveLength(3);
    expect(responses.filter((r) => r.status === 409)).toHaveLength(27);
    expect(responses.filter((r) => r.status >= 500)).toHaveLength(0);

    const seats = await pool.query<{ seats_available: number }>(
      'SELECT seats_available FROM events WHERE id = $1',
      [eventId],
    );
    expect(seats.rows[0]?.seats_available).toBe(1);

    const booked = await pool.query<{ total: string; rows: string }>(
      "SELECT COUNT(*) AS rows, COALESCE(SUM(tickets), 0) AS total FROM bookings WHERE event_id = $1 AND status = 'confirmed'",
      [eventId],
    );
    expect(booked.rows[0]).toEqual({ rows: '3', total: '9' });
  });

  it('preserves seat conservation during 20 parallel add-seats(+1) interleaved with 20 parallel book(1) (EV-11)', async () => {
    const eventId = await seedEvent('SC-CONT-1', 20);

    const [adds, books] = await Promise.all([
      Promise.all(
        Array.from({ length: 20 }, () =>
          request(app)
            .post(`/api/events/${eventId}/add-seats`)
            .set('authorization', `Bearer ${adminToken}`)
            .send({ seats: 1 }),
        ),
      ),
      Promise.all(
        Array.from({ length: 20 }, () =>
          request(app)
            .post(`/api/events/${eventId}/book`)
            .set('authorization', `Bearer ${userToken}`)
            .send({ tickets: 1 }),
        ),
      ),
    ]);

    const addOk = adds.filter((r) => r.status === 200).length;
    const bookOk = books.filter((r) => r.status === 201).length;
    expect(adds.every((r) => r.status === 200)).toBe(true);
    expect(books.filter((r) => r.status >= 500)).toHaveLength(0);

    const state = await pool.query<{ seats_available: number; confirmed: string }>(
      `SELECT e.seats_available,
              (SELECT COALESCE(SUM(b.tickets), 0) FROM bookings b WHERE b.event_id = e.id AND b.status = 'confirmed') AS confirmed
       FROM events e WHERE e.id = $1`,
      [eventId],
    );
    expect(state.rows[0]?.seats_available).toBeGreaterThanOrEqual(0);
    expect(state.rows[0]!.seats_available + Number(state.rows[0]!.confirmed)).toBe(20 + addOk);
    expect(Number(state.rows[0]!.confirmed)).toBe(bookOk);
  });
});
