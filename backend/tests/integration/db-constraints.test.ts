import type { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { closeDbPool, createDbPool } from '../../src/db/client.js';
import { runMigrations } from '../../src/db/migrate.js';
import { startPostgresContainer, type StartedTestPostgres } from '../helpers/pg-container.js';

async function expectPgConstraint(promise: Promise<unknown>, code: string, constraint: string) {
  await expect(promise).rejects.toMatchObject({ code, constraint });
}

describe('PostgreSQL schema constraints and indexes (F-07b)', () => {
  let pg: StartedTestPostgres;
  let pool: Pool;

  beforeAll(async () => {
    pg = await startPostgresContainer();
    pool = createDbPool(pg.connectionUri, 5);
    await runMigrations(pool);
  }, 90_000);

  afterAll(async () => {
    await closeDbPool(pool);
    await pg?.stop();
  });

  beforeEach(async () => {
    await pool.query('TRUNCATE bookings, events, users RESTART IDENTITY CASCADE');
  });

  it('enforces user constraints with exact SQLSTATE and constraint names', async () => {
    await pool.query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ('Ada', 'ada@example.com', 'h', 'user')`,
    );
    await expectPgConstraint(
      pool.query(
        `INSERT INTO users (name, email, password_hash) VALUES ('Ada2', 'ada@example.com', 'h')`,
      ),
      '23505',
      'users_email_unique',
    );
    await expectPgConstraint(
      pool.query(
        `INSERT INTO users (name, email, password_hash) VALUES ('Upper', 'Upper@Example.com', 'h')`,
      ),
      '23514',
      'users_email_lower_check',
    );
    await expectPgConstraint(
      pool.query(
        `INSERT INTO users (name, email, password_hash, role) VALUES ('Bad', 'bad@example.com', 'h', 'root')`,
      ),
      '23514',
      'users_role_check',
    );
    await expectPgConstraint(
      pool.query(
        `INSERT INTO users (name, email, password_hash) VALUES ('   ', 'blank@example.com', 'h')`,
      ),
      '23514',
      'users_name_len_check',
    );
  });

  it('enforces event constraints with exact SQLSTATE and constraint names', async () => {
    const base = `INSERT INTO events (code, name, venue, category, starts_at, ticket_price_minor, seats_available) VALUES`;
    await pool.query(
      `${base} ('SC-001', 'Show', 'Hall', 'concert', now() + interval '1 day', 1000, 10)`,
    );
    await expectPgConstraint(
      pool.query(
        `${base} ('SC-001', 'Dup', 'Hall', 'concert', now() + interval '1 day', 1000, 10)`,
      ),
      '23505',
      'events_code_unique',
    );
    await expectPgConstraint(
      pool.query(
        `${base} ('bad-code', 'Bad', 'Hall', 'concert', now() + interval '1 day', 1000, 10)`,
      ),
      '23514',
      'events_code_format_check',
    );
    await expectPgConstraint(
      pool.query(
        `${base} ('SC-002', 'BadCat', 'Hall', 'workshop', now() + interval '1 day', 1000, 10)`,
      ),
      '23514',
      'events_category_check',
    );
    await expectPgConstraint(
      pool.query(
        `${base} ('SC-003', 'NegSeat', 'Hall', 'sports', now() + interval '1 day', 1000, -1)`,
      ),
      '23514',
      'events_seats_available_check',
    );
    await expectPgConstraint(
      pool.query(
        `${base} ('SC-004', 'NegPrice', 'Hall', 'theatre', now() + interval '1 day', -1, 10)`,
      ),
      '23514',
      'events_ticket_price_check',
    );
  });

  it('enforces booking invariants, FK RESTRICT SQLSTATEs, and required query indexes', async () => {
    const u = await pool.query<{ id: string }>(
      `INSERT INTO users (name, email, password_hash) VALUES ('Bob', 'bob@example.com', 'h') RETURNING id`,
    );
    const e = await pool.query<{ id: string }>(
      `INSERT INTO events (code, name, venue, category, starts_at, ticket_price_minor, seats_available)
       VALUES ('EVT-1', 'Conf', 'Main', 'conference', now() + interval '1 day', 500, 10) RETURNING id`,
    );
    const uid = u.rows[0]!.id;
    const eid = e.rows[0]!.id;

    await expectPgConstraint(
      pool.query(
        `INSERT INTO bookings (user_id, event_id, tickets, unit_price_minor, total_price_minor) VALUES ($1, $2, 0, 500, 0)`,
        [uid, eid],
      ),
      '23514',
      'bookings_tickets_positive_check',
    );
    await expectPgConstraint(
      pool.query(
        `INSERT INTO bookings (user_id, event_id, tickets, unit_price_minor, total_price_minor) VALUES ($1, $2, 2, 500, 999)`,
        [uid, eid],
      ),
      '23514',
      'bookings_total_price_check',
    );
    await expectPgConstraint(
      pool.query(
        `INSERT INTO bookings (user_id, event_id, tickets, unit_price_minor, total_price_minor, status) VALUES ($1, $2, 1, 500, 500, 'pending')`,
        [uid, eid],
      ),
      '23514',
      'bookings_status_check',
    );
    await expectPgConstraint(
      pool.query(
        `INSERT INTO bookings (user_id, event_id, tickets, unit_price_minor, total_price_minor, status, cancelled_at) VALUES ($1, $2, 1, 500, 500, 'cancelled', NULL)`,
        [uid, eid],
      ),
      '23514',
      'bookings_cancelled_at_consistency_check',
    );
    await expectPgConstraint(
      pool.query(
        `INSERT INTO bookings (user_id, event_id, tickets, unit_price_minor, total_price_minor, status, cancelled_at) VALUES ($1, $2, 1, 500, 500, 'confirmed', now())`,
        [uid, eid],
      ),
      '23514',
      'bookings_cancelled_at_consistency_check',
    );

    await pool.query(
      `INSERT INTO bookings (user_id, event_id, tickets, unit_price_minor, total_price_minor) VALUES ($1, $2, 2, 500, 1000)`,
      [uid, eid],
    );
    await expectPgConstraint(
      pool.query(`DELETE FROM users WHERE id = $1`, [uid]),
      '23503',
      'bookings_user_id_users_id_fk',
    );
    await expectPgConstraint(
      pool.query(`DELETE FROM events WHERE id = $1`, [eid]),
      '23503',
      'bookings_event_id_events_id_fk',
    );

    const idx = await pool.query<{ indexname: string }>(
      `SELECT indexname FROM pg_indexes WHERE schemaname = 'public' AND tablename IN ('events', 'bookings')`,
    );
    const names = idx.rows.map((r) => r.indexname);
    expect(names).toEqual(
      expect.arrayContaining([
        'events_starts_at_idx',
        'bookings_user_booked_at_idx',
        'bookings_event_id_idx',
      ]),
    );
  });
});
