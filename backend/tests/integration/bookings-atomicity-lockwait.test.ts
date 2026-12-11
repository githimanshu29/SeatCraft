import type { Express } from 'express';
import type { Pool } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { closeDbPool, createDbPool } from '../../src/db/client.js';
import { runMigrations } from '../../src/db/migrate.js';
import { createBookingsRepository } from '../../src/modules/bookings/bookings.repository.js';
import { startPostgresContainer, type StartedTestPostgres } from '../helpers/pg-container.js';
import { createTestEnv } from '../helpers/test-env.js';

describe('Booking atomicity rollback (B-08) & lock-wait start-time cutoff (B-15, BK-15)', () => {
  let pg: StartedTestPostgres;
  let pool: Pool;
  let app: Express;
  let userToken: string;
  let userId: string;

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
      .send({ name: 'Race User', email: 'race@example.com', password: 'password123' });
    userToken = reg.body.token as string;
    userId = reg.body.user.id as string;
  });

  it('rolls back seat decrement completely when booking insert throws inside transaction (B-08, I3)', async () => {
    const inserted = await pool.query<{ id: string }>(
      `INSERT INTO events (code, name, venue, category, starts_at, ticket_price_minor, seats_available)
       VALUES ('SC-RB-1', 'Rollback Concert', 'Hall', 'concert', '2027-10-01T18:00:00Z', 50000, 10)
       RETURNING id`,
    );
    const eventId = inserted.rows[0]!.id;

    const faultRepo = createBookingsRepository(pool, {
      insertBookingRow: async () => {
        throw new Error('Injected booking insert fault');
      },
    });

    await expect(faultRepo.createBooking(userId, eventId, 4)).rejects.toThrow(
      'Injected booking insert fault',
    );

    const seats = await pool.query<{ seats_available: number }>(
      'SELECT seats_available FROM events WHERE id = $1',
      [eventId],
    );
    expect(seats.rows[0]?.seats_available).toBe(10);

    const bookings = await pool.query('SELECT id FROM bookings WHERE event_id = $1', [eventId]);
    expect(bookings.rowCount).toBe(0);
  });

  it('rejects a booking blocked on FOR UPDATE across starts_at with 409 EVENT_STARTED via clock_timestamp() (B-15, BK-15)', async () => {
    const inserted = await pool.query<{ id: string }>(
      `INSERT INTO events (code, name, venue, category, starts_at, ticket_price_minor, seats_available)
       VALUES ('SC-LW-1', 'Lock Wait Show', 'Hall', 'concert', clock_timestamp() + interval '600 milliseconds', 50000, 5)
       RETURNING id`,
    );
    const eventId = inserted.rows[0]!.id;

    const holder = await pool.connect();
    let res: request.Response;
    try {
      await holder.query('BEGIN');
      await holder.query('SELECT id FROM events WHERE id = $1 FOR UPDATE', [eventId]);

      // Request starts while event is still in the future, then blocks on the event row lock.
      const bookingPromise = request(app)
        .post(`/api/events/${eventId}/book`)
        .set('authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      await new Promise((resolve) => setTimeout(resolve, 900));
      await holder.query('COMMIT');
      res = await bookingPromise;
    } catch (err) {
      await holder.query('ROLLBACK').catch(() => undefined);
      throw err;
    } finally {
      holder.release();
    }

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_STARTED');

    const seats = await pool.query<{ seats_available: number }>(
      'SELECT seats_available FROM events WHERE id = $1',
      [eventId],
    );
    expect(seats.rows[0]?.seats_available).toBe(5);

    const bookings = await pool.query('SELECT id FROM bookings WHERE event_id = $1', [eventId]);
    expect(bookings.rowCount).toBe(0);
  });

  it('rolls back cancellation status flip when seat restoration throws inside transaction (C-07, I3)', async () => {
    const evt = await pool.query<{ id: string }>(
      `INSERT INTO events (code, name, venue, category, starts_at, ticket_price_minor, seats_available)
       VALUES ('SC-RB-CN', 'Cancel Rollback', 'Hall', 'concert', '2027-10-01T18:00:00Z', 50000, 10)
       RETURNING id`,
    );
    const eventId = evt.rows[0]!.id;

    const repo = createBookingsRepository(pool);
    const created = await repo.createBooking(userId, eventId, 3);
    expect(created).not.toBeNull();

    const faultRepo = createBookingsRepository(pool, {
      restoreEventSeats: async () => {
        throw new Error('Injected cancel restore fault');
      },
    });

    await expect(faultRepo.cancelBooking(userId, created!.id)).rejects.toThrow(
      'Injected cancel restore fault',
    );

    const bkg = await pool.query<{ status: string; cancelled_at: Date | null }>(
      'SELECT status, cancelled_at FROM bookings WHERE id = $1',
      [created!.id],
    );
    expect(bkg.rows[0]).toEqual({ status: 'confirmed', cancelled_at: null });

    const seats = await pool.query<{ seats_available: number }>(
      'SELECT seats_available FROM events WHERE id = $1',
      [eventId],
    );
    expect(seats.rows[0]?.seats_available).toBe(7);
  });

  it('rejects a cancellation blocked on FOR UPDATE across starts_at with 409 EVENT_STARTED via clock_timestamp() (C-10, CN-10)', async () => {
    const evt = await pool.query<{ id: string }>(
      `INSERT INTO events (code, name, venue, category, starts_at, ticket_price_minor, seats_available)
       VALUES ('SC-LW-CN', 'Cancel Lock Wait', 'Hall', 'concert', clock_timestamp() + interval '600 milliseconds', 50000, 3)
       RETURNING id`,
    );
    const eventId = evt.rows[0]!.id;

    const bkg = await pool.query<{ id: string }>(
      `INSERT INTO bookings (user_id, event_id, tickets, unit_price_minor, total_price_minor, status)
       VALUES ($1, $2, 2, 50000, 100000, 'confirmed')
       RETURNING id`,
      [userId, eventId],
    );
    const bookingId = bkg.rows[0]!.id;

    const holder = await pool.connect();
    let res: request.Response;
    try {
      await holder.query('BEGIN');
      await holder.query('SELECT id FROM events WHERE id = $1 FOR UPDATE', [eventId]);

      const cancelPromise = request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('authorization', `Bearer ${userToken}`);

      await new Promise((resolve) => setTimeout(resolve, 900));
      await holder.query('COMMIT');
      res = await cancelPromise;
    } catch (err) {
      await holder.query('ROLLBACK').catch(() => undefined);
      throw err;
    } finally {
      holder.release();
    }

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_STARTED');

    const row = await pool.query<{ status: string; cancelled_at: Date | null }>(
      'SELECT status, cancelled_at FROM bookings WHERE id = $1',
      [bookingId],
    );
    expect(row.rows[0]).toEqual({ status: 'confirmed', cancelled_at: null });

    const seats = await pool.query<{ seats_available: number }>(
      'SELECT seats_available FROM events WHERE id = $1',
      [eventId],
    );
    expect(seats.rows[0]?.seats_available).toBe(3);
  });
});
