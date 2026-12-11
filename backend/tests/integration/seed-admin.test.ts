import type { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { closeDbPool, createDbPool } from '../../src/db/client.js';
import { runMigrations } from '../../src/db/migrate.js';
import { hashPassword, verifyPassword } from '../../src/modules/auth/password.js';
import { seedAdmin } from '../../src/scripts/seed-admin.js';
import { startPostgresContainer, type StartedTestPostgres } from '../helpers/pg-container.js';

describe('seed:admin script (A-16)', () => {
  let pg: StartedTestPostgres;
  let pool: Pool;

  beforeAll(async () => {
    pg = await startPostgresContainer();
    pool = createDbPool(pg.connectionUri, 10);
    await runMigrations(pool);
  }, 90_000);

  afterAll(async () => {
    await closeDbPool(pool);
    await pg?.stop();
  });

  beforeEach(async () => {
    await pool.query('TRUNCATE bookings, events, users RESTART IDENTITY CASCADE');
  });

  it('creates an admin user with Argon2id hash and normalized lowercase email from env', async () => {
    const seeded = await seedAdmin({
      pool,
      env: {
        ADMIN_NAME: '  Seatcraft Admin  ',
        ADMIN_EMAIL: 'Admin@SeatCraft.Local',
        ADMIN_PASSWORD: 'ChangeMeDevAdmin123!',
      },
    });

    expect(seeded).toEqual({
      id: expect.any(String),
      name: 'Seatcraft Admin',
      email: 'admin@seatcraft.local',
      role: 'admin',
    });

    const dbRes = await pool.query<{
      name: string;
      email: string;
      role: string;
      password_hash: string;
    }>('SELECT name, email, role, password_hash FROM users WHERE email = $1', [
      'admin@seatcraft.local',
    ]);
    expect(dbRes.rows).toHaveLength(1);
    expect(dbRes.rows[0]!.role).toBe('admin');
    expect(dbRes.rows[0]!.password_hash.startsWith('$argon2id$')).toBe(true);
    await expect(
      verifyPassword(dbRes.rows[0]!.password_hash, 'ChangeMeDevAdmin123!'),
    ).resolves.toBe(true);
  });

  it('updates an existing user idempotently across repeated runs and sets role to admin', async () => {
    const oldHash = await hashPassword('InitialUserPass123!');
    await pool.query(
      "INSERT INTO users (name, email, password_hash, role) VALUES ('Old Name', 'admin@seatcraft.local', $1, 'user')",
      [oldHash],
    );

    const second = await seedAdmin({
      pool,
      env: {
        ADMIN_NAME: 'Updated Admin',
        ADMIN_EMAIL: 'ADMIN@SEATCRAFT.LOCAL',
        ADMIN_PASSWORD: 'RotatedAdminPass456!',
      },
    });

    expect(second.name).toBe('Updated Admin');
    expect(second.role).toBe('admin');

    const dbRes = await pool.query<{ name: string; role: string; password_hash: string }>(
      'SELECT name, role, password_hash FROM users WHERE email = $1',
      ['admin@seatcraft.local'],
    );
    expect(dbRes.rows).toHaveLength(1);
    expect(dbRes.rows[0]!.name).toBe('Updated Admin');
    expect(dbRes.rows[0]!.role).toBe('admin');
    await expect(
      verifyPassword(dbRes.rows[0]!.password_hash, 'RotatedAdminPass456!'),
    ).resolves.toBe(true);
    await expect(verifyPassword(dbRes.rows[0]!.password_hash, 'InitialUserPass123!')).resolves.toBe(
      false,
    );
  });

  it('rejects missing or invalid ADMIN_* configuration without modifying the database', async () => {
    await expect(
      seedAdmin({
        pool,
        env: { ADMIN_NAME: '', ADMIN_EMAIL: 'not-an-email', ADMIN_PASSWORD: 'short' },
      }),
    ).rejects.toThrow(/Invalid admin seed configuration/i);
  });
});
