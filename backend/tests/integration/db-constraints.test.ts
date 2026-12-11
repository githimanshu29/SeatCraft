import type { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { closeDbPool, createDbPool } from '../../src/db/client.js';
import { runMigrations } from '../../src/db/migrate.js';
import { startPostgresContainer, type StartedTestPostgres } from '../helpers/pg-container.js';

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

  it('enforces user constraints (unique lowercase email, role enum, non-blank name)', async () => {
    await pool.query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ('Ada', 'ada@example.com', 'h', 'user')`,
    );
    await expect(
      pool.query(
        `INSERT INTO users (name, email, password_hash) VALUES ('Ada2', 'ada@example.com', 'h')`,
      ),
    ).rejects.toThrow();
    await expect(
      pool.query(
        `INSERT INTO users (name, email, password_hash) VALUES ('Upper', 'Upper@Example.com', 'h')`,
      ),
    ).rejects.toThrow();
    await expect(
      pool.query(
        `INSERT INTO users (name, email, password_hash, role) VALUES ('Bad', 'bad@example.com', 'h', 'root')`,
      ),
    ).rejects.toThrow();
    await expect(
      pool.query(
        `INSERT INTO users (name, email, password_hash) VALUES ('   ', 'blank@example.com', 'h')`,
      ),
    ).rejects.toThrow();
  });

  it('enforces event constraints (unique valid code, closed category, price and seats bounds)', async () => {
    const base = `INSERT INTO events (code, name, venue, category, starts_at, ticket_price_minor, seats_available) VALUES`;
    await pool.query(
      `${base} ('SC-001', 'Show', 'Hall', 'concert', now() + interval '1 day', 1000, 10)`,
    );
    await expect(
      pool.query(
        `${base} ('SC-001', 'Dup', 'Hall', 'concert', now() + interval '1 day', 1000, 10)`,
      ),
    ).rejects.toThrow();
    await expect(
      pool.query(
        `${base} ('bad-code', 'Bad', 'Hall', 'concert', now() + interval '1 day', 1000, 10)`,
      ),
    ).rejects.toThrow();
    await expect(
      pool.query(
        `${base} ('SC-002', 'BadCat', 'Hall', 'workshop', now() + interval '1 day', 1000, 10)`,
      ),
    ).rejects.toThrow();
    await expect(
      pool.query(
        `${base} ('SC-003', 'NegSeat', 'Hall', 'sports', now() + interval '1 day', 1000, -1)`,
      ),
    ).rejects.toThrow();
    await expect(
      pool.query(
        `${base} ('SC-004', 'NegPrice', 'Hall', 'theatre', now() + interval '1 day', -1, 10)`,
      ),
    ).rejects.toThrow();
  });

  it('enforces booking invariants, FK RESTRICT, and required query indexes', async () => {
    const u = await pool.query<{ id: string }>(
      `INSERT INTO users (name, email, password_hash) VALUES ('Bob', 'bob@example.com', 'h') RETURNING id`,
    );
    const e = await pool.query<{ id: string }>(
      `INSERT INTO events (code, name, venue, category, starts_at, ticket_price_minor, seats_available)
       VALUES ('EVT-1', 'Conf', 'Main', 'conference', now() + interval '1 day', 500, 10) RETURNING id`,
    );
    const uid = u.rows[0]!.id;
    const eid = e.rows[0]!.id;

    await expect(
      pool.query(
        `INSERT INTO bookings (user_id, event_id, tickets, unit_price_minor, total_price_minor) VALUES ($1, $2, 0, 500, 0)`,
        [uid, eid],
      ),
    ).rejects.toThrow();
    await expect(
      pool.query(
        `INSERT INTO bookings (user_id, event_id, tickets, unit_price_minor, total_price_minor) VALUES ($1, $2, 2, 500, 999)`,
        [uid, eid],
      ),
    ).rejects.toThrow();
    await expect(
      pool.query(
        `INSERT INTO bookings (user_id, event_id, tickets, unit_price_minor, total_price_minor, status) VALUES ($1, $2, 1, 500, 500, 'pending')`,
        [uid, eid],
      ),
    ).rejects.toThrow();
    await expect(
      pool.query(
        `INSERT INTO bookings (user_id, event_id, tickets, unit_price_minor, total_price_minor, status, cancelled_at) VALUES ($1, $2, 1, 500, 500, 'cancelled', NULL)`,
        [uid, eid],
      ),
    ).rejects.toThrow();
    await expect(
      pool.query(
        `INSERT INTO bookings (user_id, event_id, tickets, unit_price_minor, total_price_minor, status, cancelled_at) VALUES ($1, $2, 1, 500, 500, 'confirmed', now())`,
        [uid, eid],
      ),
    ).rejects.toThrow();

    await pool.query(
      `INSERT INTO bookings (user_id, event_id, tickets, unit_price_minor, total_price_minor) VALUES ($1, $2, 2, 500, 1000)`,
      [uid, eid],
    );
    await expect(pool.query(`DELETE FROM users WHERE id = $1`, [uid])).rejects.toThrow();
    await expect(pool.query(`DELETE FROM events WHERE id = $1`, [eid])).rejects.toThrow();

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
