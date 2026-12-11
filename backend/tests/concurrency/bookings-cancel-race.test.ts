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

describe('POST /api/bookings/:id/cancel & delete-vs-book contention races (C-06, CN-04, CN-09, EV-13)', () => {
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
      .send({ name: 'Race User', email: 'race@example.com', password: 'password123' });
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
        name: 'Cancel Race Show',
        venue: 'Arena',
        category: 'concert',
        startsAt: '2027-10-15T18:00:00Z',
        ticketPrice: 100,
        seatsAvailable: seats,
      });
    return res.body.id as string;
  }

  it('restores seats exactly once for 20 parallel cancel calls on one booking (C-06, CN-04, I5)', async () => {
    const eventId = await seedEvent('CN-RACE-20', 10);
    const booked = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('authorization', `Bearer ${userToken}`)
      .send({ tickets: 4 });
    const bookingId = booked.body.id as string;

    const responses = await Promise.all(
      Array.from({ length: 20 }, () =>
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('authorization', `Bearer ${userToken}`),
      ),
    );

    expect(responses.filter((r) => r.status === 200)).toHaveLength(1);
    expect(responses.filter((r) => r.status === 409)).toHaveLength(19);
    expect(responses.filter((r) => r.status >= 500)).toHaveLength(0);

    const seats = await pool.query<{ seats_available: number }>(
      'SELECT seats_available FROM events WHERE id = $1',
      [eventId],
    );
    expect(seats.rows[0]?.seats_available).toBe(10);
  });

  it('conserves I1/I2 during simultaneous cancels and parallel re-bookings (CN-09, E3)', async () => {
    const eventId = await seedEvent('CN-CONT-9', 10);
    const b1 = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('authorization', `Bearer ${userToken}`)
      .send({ tickets: 5 });
    const b2 = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('authorization', `Bearer ${userToken}`)
      .send({ tickets: 5 });

    const all = await Promise.all([
      request(app)
        .post(`/api/bookings/${b1.body.id as string}/cancel`)
        .set('authorization', `Bearer ${userToken}`),
      request(app)
        .post(`/api/bookings/${b2.body.id as string}/cancel`)
        .set('authorization', `Bearer ${userToken}`),
      ...Array.from({ length: 10 }, () =>
        request(app)
          .post(`/api/events/${eventId}/book`)
          .set('authorization', `Bearer ${userToken}`)
          .send({ tickets: 5 }),
      ),
    ]);

    expect(all.filter((r) => r.status >= 500)).toHaveLength(0);

    const state = await pool.query<{ seats_available: number; confirmed: string }>(
      `SELECT e.seats_available,
              (SELECT COALESCE(SUM(b.tickets), 0) FROM bookings b WHERE b.event_id = e.id AND b.status = 'confirmed') AS confirmed
       FROM events e WHERE e.id = $1`,
      [eventId],
    );
    expect(state.rows[0]!.seats_available).toBeGreaterThanOrEqual(0);
    expect(state.rows[0]!.seats_available + Number(state.rows[0]!.confirmed)).toBe(10);
  });

  it('resolves parallel DELETE /events/:id vs POST /book without 500s or orphan bookings (EV-13)', async () => {
    const eventId = await seedEvent('EV-DEL-RACE', 5);

    const [delRes, bookRes] = await Promise.all([
      request(app).delete(`/api/events/${eventId}`).set('authorization', `Bearer ${adminToken}`),
      request(app)
        .post(`/api/events/${eventId}/book`)
        .set('authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 }),
    ]);

    expect(delRes.status).toBeLessThan(500);
    expect(bookRes.status).toBeLessThan(500);

    const eventsLeft = await pool.query('SELECT id FROM events WHERE id = $1', [eventId]);
    const bookingsLeft = await pool.query('SELECT id FROM bookings WHERE event_id = $1', [eventId]);
    if (delRes.status === 204) {
      expect(bookRes.status).toBe(404);
      expect(eventsLeft.rowCount).toBe(0);
      expect(bookingsLeft.rowCount).toBe(0);
    } else {
      expect(delRes.status).toBe(409);
      expect(bookRes.status).toBe(201);
      expect(eventsLeft.rowCount).toBe(1);
      expect(bookingsLeft.rowCount).toBe(1);
    }
  });
});
