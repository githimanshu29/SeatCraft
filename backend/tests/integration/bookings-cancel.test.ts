import type { Express } from 'express';
import type { Pool } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { closeDbPool, createDbPool } from '../../src/db/client.js';
import { runMigrations } from '../../src/db/migrate.js';
import { startPostgresContainer, type StartedTestPostgres } from '../helpers/pg-container.js';
import { createTestEnv } from '../helpers/test-env.js';

describe('POST /api/bookings/:id/cancel — auth, lookup & seat restore (C-01, C-03)', () => {
  let pg: StartedTestPostgres;
  let pool: Pool;
  let app: Express;
  let ownerToken: string;
  let eventId: string;
  let bookingId: string;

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
      .send({ name: 'Owner', email: 'owner@example.com', password: 'password123' });
    ownerToken = reg.body.token as string;

    const evt = await pool.query<{ id: string }>(
      `INSERT INTO events (code, name, venue, category, starts_at, ticket_price_minor, seats_available)
       VALUES ('CN-EVT-1', 'Cancelable Show', 'Main Hall', 'concert', '2027-10-15T19:00:00Z', 40000, 10)
       RETURNING id`,
    );
    eventId = evt.rows[0]!.id;

    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('authorization', `Bearer ${ownerToken}`)
      .send({ tickets: 4 });
    bookingId = bookRes.body.id as string;
  });

  it('requires auth, validates UUID param, and returns 404 for unknown booking (C-03)', async () => {
    expect((await request(app).post(`/api/bookings/${bookingId}/cancel`)).status).toBe(401);

    const badId = await request(app)
      .post('/api/bookings/not-a-uuid/cancel')
      .set('authorization', `Bearer ${ownerToken}`);
    expect(badId.status).toBe(400);
    expect(badId.body.error.code).toBe('VALIDATION_ERROR');

    const missing = await request(app)
      .post('/api/bookings/00000000-0000-4000-8000-000000000000/cancel')
      .set('authorization', `Bearer ${ownerToken}`);
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('NOT_FOUND');
  });

  it('cancels confirmed future booking for owner and restores seats atomically (C-01, CN-01)', async () => {
    const res = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      id: bookingId,
      eventId,
      tickets: 4,
      status: 'cancelled',
      canCancel: false,
    });
    expect(typeof res.body.cancelledAt).toBe('string');

    const evt = await pool.query<{ seats_available: number }>(
      'SELECT seats_available FROM events WHERE id = $1',
      [eventId],
    );
    expect(evt.rows[0]?.seats_available).toBe(10);

    const bkg = await pool.query<{ status: string; cancelled_at: Date | null }>(
      'SELECT status, cancelled_at FROM bookings WHERE id = $1',
      [bookingId],
    );
    expect(bkg.rows[0]?.status).toBe('cancelled');
    expect(bkg.rows[0]?.cancelled_at).toBeInstanceOf(Date);
  });

  it('rejects non-owner cancel with 403 FORBIDDEN without mutating booking or seats (C-02, CN-02)', async () => {
    const other = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Other', email: 'other@example.com', password: 'password123' });

    const res = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('authorization', `Bearer ${other.body.token as string}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');

    const bkg = await pool.query<{ status: string }>('SELECT status FROM bookings WHERE id = $1', [
      bookingId,
    ]);
    expect(bkg.rows[0]?.status).toBe('confirmed');

    const evt = await pool.query<{ seats_available: number }>(
      'SELECT seats_available FROM events WHERE id = $1',
      [eventId],
    );
    expect(evt.rows[0]?.seats_available).toBe(6);
  });

  it('rejects duplicate cancel with 409, allows re-booking freed seats, and shows canCancel=false in /me (C-04, C-08)', async () => {
    expect(
      (
        await request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('authorization', `Bearer ${ownerToken}`)
      ).status,
    ).toBe(200);

    const secondCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('authorization', `Bearer ${ownerToken}`);
    expect(secondCancel.status).toBe(409);
    expect(secondCancel.body.error.code).toBe('BOOKING_ALREADY_CANCELLED');

    const evt = await pool.query<{ seats_available: number }>(
      'SELECT seats_available FROM events WHERE id = $1',
      [eventId],
    );
    expect(evt.rows[0]?.seats_available).toBe(10);

    const rebook = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('authorization', `Bearer ${ownerToken}`)
      .send({ tickets: 10 });
    expect(rebook.status).toBe(201);

    const me = await request(app)
      .get('/api/bookings/me')
      .set('authorization', `Bearer ${ownerToken}`);
    expect(me.status).toBe(200);
    const oldBooking = (
      me.body.data as Array<{ id: string; status: string; canCancel: boolean }>
    ).find((b) => b.id === bookingId);
    expect(oldBooking).toMatchObject({ status: 'cancelled', canCancel: false });
  });

  it('rejects cancellation after event starts with 409 EVENT_STARTED leaving status confirmed (C-05, CN-05)', async () => {
    await pool.query(
      "UPDATE events SET starts_at = clock_timestamp() - interval '1 second' WHERE id = $1",
      [eventId],
    );

    const res = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('authorization', `Bearer ${ownerToken}`);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_STARTED');

    const bkg = await pool.query<{ status: string; cancelled_at: Date | null }>(
      'SELECT status, cancelled_at FROM bookings WHERE id = $1',
      [bookingId],
    );
    expect(bkg.rows[0]).toEqual({ status: 'confirmed', cancelled_at: null });

    const evt = await pool.query<{ seats_available: number }>(
      'SELECT seats_available FROM events WHERE id = $1',
      [eventId],
    );
    expect(evt.rows[0]?.seats_available).toBe(6);
  });
});
