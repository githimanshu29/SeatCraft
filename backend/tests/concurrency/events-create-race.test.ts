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

describe('POST /api/events — code uniqueness concurrency race (E-07, EV-06)', () => {
  let pg: StartedTestPostgres;
  let pool: Pool;
  let app: Express;
  let adminToken: string;

  beforeAll(async () => {
    pg = await startPostgresContainer();
    pool = createDbPool(pg.connectionUri, 15);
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
  });

  it('handles 20 parallel event creates with one code cleanly (1x201, 19x409, zero 500)', async () => {
    const responses = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        request(app)
          .post('/api/events')
          .set('authorization', `Bearer ${adminToken}`)
          .send({
            code: i % 2 === 0 ? 'SC-RACE-1' : 'sc-race-1',
            name: `Concert ${i}`,
            venue: 'Main Arena',
            category: 'concert',
            startsAt: '2027-07-01T19:00:00Z',
            ticketPrice: 500,
            seatsAvailable: 100,
          }),
      ),
    );

    const statuses = responses.map((r) => r.status);
    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(statuses.filter((s) => s === 409)).toHaveLength(19);
    expect(statuses.filter((s) => s >= 500)).toHaveLength(0);

    for (const conflict of responses.filter((r) => r.status === 409)) {
      expect(conflict.body.error.code).toBe('EVENT_CODE_TAKEN');
    }

    const dbCount = await pool.query<{ count: string }>(
      "SELECT count(*) FROM events WHERE code = 'SC-RACE-1'",
    );
    expect(Number(dbCount.rows[0]!.count)).toBe(1);
  });
});
