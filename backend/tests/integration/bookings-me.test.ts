import type { Express } from 'express';
import { Client, type Pool } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { closeDbPool, createDbPool } from '../../src/db/client.js';
import { runMigrations } from '../../src/db/migrate.js';
import { startPostgresContainer, type StartedTestPostgres } from '../helpers/pg-container.js';
import { createTestEnv } from '../helpers/test-env.js';

describe('GET /api/bookings/me — ownership, order, canCancel, pagination & no N+1 (B-13, BK-13, BK-14)', () => {
  let pg: StartedTestPostgres;
  let pool: Pool;
  let app: Express;
  let tokenA: string;
  let userAId: string;
  let userBId: string;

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
    const regA = await request(app)
      .post('/api/auth/register')
      .send({ name: 'User A', email: 'a@example.com', password: 'password123' });
    tokenA = regA.body.token as string;
    userAId = regA.body.user.id as string;

    const regB = await request(app)
      .post('/api/auth/register')
      .send({ name: 'User B', email: 'b@example.com', password: 'password123' });
    userBId = regB.body.user.id as string;
  });

  it('requires auth, scopes to caller, sorts newest first, joins event info, and computes canCancel (B-13, BK-13)', async () => {
    expect((await request(app).get('/api/bookings/me')).status).toBe(401);

    const badPage = await request(app)
      .get('/api/bookings/me?page=0')
      .set('authorization', `Bearer ${tokenA}`);
    expect(badPage.status).toBe(400);

    const evts = await pool.query<{ id: string }>(
      `INSERT INTO events (code, name, venue, category, starts_at, ticket_price_minor, seats_available)
       VALUES
         ('ME-FUT', 'Future Jazz', 'Blue Hall', 'concert', '2027-09-01T18:00:00Z', 50000, 10),
         ('ME-PAST', 'Past Opera', 'Old Stage', 'theatre', '2020-01-01T18:00:00Z', 75000, 10)
       RETURNING id`,
    );
    const futureId = evts.rows[0]!.id;
    const pastId = evts.rows[1]!.id;

    await pool.query(
      `INSERT INTO bookings (user_id, event_id, tickets, unit_price_minor, total_price_minor, status, booked_at, cancelled_at)
       VALUES
         ($1, $3, 1, 75000, 75000, 'confirmed', '2026-01-01T10:00:00Z', NULL),
         ($1, $4, 2, 50000, 100000, 'cancelled', '2026-01-02T10:00:00Z', '2026-01-02T11:00:00Z'),
         ($1, $4, 3, 50000, 150000, 'confirmed', '2026-01-03T10:00:00Z', NULL),
         ($2, $4, 1, 50000, 50000, 'confirmed', '2026-01-04T10:00:00Z', NULL)`,
      [userAId, userBId, pastId, futureId],
    );

    const res = await request(app).get('/api/bookings/me').set('authorization', `Bearer ${tokenA}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ page: 1, pageSize: 12, total: 3 });
    expect(res.body.data).toHaveLength(3);
    expect(res.body.data).toMatchObject([
      {
        eventId: futureId,
        eventName: 'Future Jazz',
        eventVenue: 'Blue Hall',
        tickets: 3,
        unitPrice: 500,
        totalPrice: 1500,
        status: 'confirmed',
        canCancel: true,
      },
      {
        eventId: futureId,
        status: 'cancelled',
        canCancel: false,
      },
      {
        eventId: pastId,
        eventName: 'Past Opera',
        status: 'confirmed',
        canCancel: false,
      },
    ]);
  });

  it('paginates consistently and keeps constant O(1) SQL query count with 15 bookings (B-13, BK-14)', async () => {
    const evt = await pool.query<{ id: string }>(
      `INSERT INTO events (code, name, venue, category, starts_at, ticket_price_minor, seats_available)
       VALUES ('ME-MANY', 'Many Shows', 'Main Dome', 'concert', '2027-10-01T18:00:00Z', 10000, 100)
       RETURNING id`,
    );
    const eventId = evt.rows[0]!.id;

    for (let i = 1; i <= 15; i += 1) {
      await pool.query(
        `INSERT INTO bookings (user_id, event_id, tickets, unit_price_minor, total_price_minor, booked_at)
         VALUES ($1, $2, 1, 10000, 10000, $3)`,
        [userAId, eventId, new Date(Date.UTC(2026, 0, i)).toISOString()],
      );
    }

    const querySpy = vi.spyOn(Client.prototype, 'query');

    try {
      const page2 = await request(app)
        .get('/api/bookings/me?page=2&pageSize=10')
        .set('authorization', `Bearer ${tokenA}`);

      expect(page2.status).toBe(200);
      expect(page2.body).toMatchObject({ page: 2, pageSize: 10, total: 15 });
      expect(page2.body.data).toHaveLength(5);
      // Bounded O(1): 1 auth user lookup + at most BEGIN/COUNT/SELECT/COMMIT (never O(N)).
      expect(querySpy.mock.calls.length).toBeLessThanOrEqual(5);
    } finally {
      querySpy.mockRestore();
    }
  });
});
