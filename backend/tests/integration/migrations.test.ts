import type { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeDbPool, createDbPool } from '../../src/db/client.js';
import { runMigrations } from '../../src/db/migrate.js';
import { startPostgresContainer, type StartedTestPostgres } from '../helpers/pg-container.js';

describe('Database migrations (F-07a)', () => {
  let pg: StartedTestPostgres;
  let pool: Pool;

  beforeAll(async () => {
    pg = await startPostgresContainer();
    pool = createDbPool(pg.connectionUri, 5);
  }, 90_000);

  afterAll(async () => {
    await closeDbPool(pool);
    await pg?.stop();
  });

  it('creates users, events, and bookings tables and is idempotent on re-run', async () => {
    await runMigrations(pool);
    await runMigrations(pool);

    const res = await pool.query<{ table_name: string }>(
      `SELECT table_name
       FROM information_schema.tables
       WHERE table_schema = 'public'
         AND table_name IN ('users', 'events', 'bookings')
       ORDER BY table_name ASC`,
    );

    expect(res.rows.map((r) => r.table_name)).toEqual(['bookings', 'events', 'users']);
  });
});
