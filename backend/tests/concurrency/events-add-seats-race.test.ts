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

describe('POST /api/events/:id/add-seats — atomic increment race (E-15)', () => {
  let pg: StartedTestPostgres;
  let pool: Pool;
  let app: Express;
  let adminToken: string;
  let eventId: string;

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

    const created = await request(app)
      .post('/api/events')
      .set('authorization', `Bearer ${adminToken}`)
      .send({
        code: 'SC-SEAT-RACE',
        name: 'Seat Race Show',
        venue: 'Hall A',
        category: 'concert',
        startsAt: '2027-09-10T18:00:00Z',
        ticketPrice: 200,
        seatsAvailable: 10,
      });
    eventId = created.body.id as string;
  });

  it('applies 30 parallel add-seats(+1) atomically without lost updates (10 -> 40)', async () => {
    const responses = await Promise.all(
      Array.from({ length: 30 }, () =>
        request(app)
          .post(`/api/events/${eventId}/add-seats`)
          .set('authorization', `Bearer ${adminToken}`)
          .send({ seats: 1 }),
      ),
    );

    expect(responses.every((r) => r.status === 200)).toBe(true);
    const dbSeats = await pool.query<{ seats_available: number }>(
      'SELECT seats_available FROM events WHERE id = $1',
      [eventId],
    );
    expect(dbSeats.rows[0]?.seats_available).toBe(40);
  });
});
