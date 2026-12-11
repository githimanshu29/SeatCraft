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

describe('POST /api/events/:id/add-seats — validation, guards & cap (E-13, E-14, E-16)', () => {
  let pg: StartedTestPostgres;
  let pool: Pool;
  let app: Express;
  let userToken: string;
  let adminToken: string;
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
    const u = await request(app)
      .post('/api/auth/register')
      .send({ name: 'User', email: 'user@example.com', password: 'password123' });
    userToken = u.body.token as string;

    await seedAdmin({
      pool,
      env: {
        ADMIN_NAME: 'Admin',
        ADMIN_EMAIL: 'admin@example.com',
        ADMIN_PASSWORD: 'admin-password-123',
      },
    });
    const a = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@example.com', password: 'admin-password-123' });
    adminToken = a.body.token as string;

    const created = await request(app)
      .post('/api/events')
      .set('authorization', `Bearer ${adminToken}`)
      .send({
        code: 'SC-300',
        name: 'Arena Show',
        venue: 'Stadium',
        category: 'sports',
        startsAt: '2027-09-01T18:00:00Z',
        ticketPrice: 400,
        seatsAvailable: 0,
      });
    eventId = created.body.id as string;
  });

  it('rejects unauthenticated 401, non-admin 403, invalid UUID 400, and unknown event 404 (E-14)', async () => {
    const anon = await request(app).post(`/api/events/${eventId}/add-seats`).send({ seats: 10 });
    expect(anon.status).toBe(401);

    const forbidden = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('authorization', `Bearer ${userToken}`)
      .send({ seats: 10 });
    expect(forbidden.status).toBe(403);

    const badUuid = await request(app)
      .post('/api/events/not-a-uuid/add-seats')
      .set('authorization', `Bearer ${adminToken}`)
      .send({ seats: 10 });
    expect(badUuid.status).toBe(400);

    const missing = await request(app)
      .post('/api/events/00000000-0000-4000-8000-000000000000/add-seats')
      .set('authorization', `Bearer ${adminToken}`)
      .send({ seats: 10 });
    expect(missing.status).toBe(404);
  });

  it.each([0, -1, 1.5, '5', 100_001, null])(
    'rejects invalid seats=%s with 400 VALIDATION_ERROR (E-13)',
    async (seats) => {
      const res = await request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('authorization', `Bearer ${adminToken}`)
        .send({ seats });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    },
  );

  it('increments seats atomically (200) and rejects overflow past 1,000,000 with 409 SEAT_LIMIT_EXCEEDED (E-14, E-16)', async () => {
    const added = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('authorization', `Bearer ${adminToken}`)
      .send({ seats: 50 });

    expect(added.status).toBe(200);
    expect(added.body.seatsAvailable).toBe(50);
    expect(added.body.status).toBe('open');
    expect(added.body.bookable).toBe(true);

    await pool.query('UPDATE events SET seats_available = 999990 WHERE id = $1', [eventId]);
    const overflow = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('authorization', `Bearer ${adminToken}`)
      .send({ seats: 11 });

    expect(overflow.status).toBe(409);
    expect(overflow.body.error.code).toBe('SEAT_LIMIT_EXCEEDED');
    const dbSeats = await pool.query<{ seats_available: number }>(
      'SELECT seats_available FROM events WHERE id = $1',
      [eventId],
    );
    expect(dbSeats.rows[0]?.seats_available).toBe(999990);
  });
});
