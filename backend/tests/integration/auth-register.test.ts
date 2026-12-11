import type { Express } from 'express';
import type { Pool } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { closeDbPool, createDbPool } from '../../src/db/client.js';
import { runMigrations } from '../../src/db/migrate.js';
import { startPostgresContainer, type StartedTestPostgres } from '../helpers/pg-container.js';
import { createTestEnv } from '../helpers/test-env.js';

describe('POST /api/auth/register — registration & invariants (A-02..A-06)', () => {
  let pg: StartedTestPostgres;
  let pool: Pool;
  let app: Express;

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
  });

  it('registers user with Argon2id hash, normalized email, token, and stripped role (A-02, A-03, A-06)', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: '  Ada Lovelace  ',
      email: 'Ada@Example.com',
      password: 'correct-horse-battery',
      role: 'admin',
      isAdmin: true,
    });

    expect(res.status).toBe(201);
    expect(res.body.user).toEqual({
      id: expect.any(String),
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      role: 'user',
    });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.user.password).toBeUndefined();
    expect(typeof res.body.token).toBe('string');
    expect(res.body.token.split('.')).toHaveLength(3);

    const dbRes = await pool.query<{ email: string; role: string; password_hash: string }>(
      'SELECT email, role, password_hash FROM users WHERE email = $1',
      ['ada@example.com'],
    );
    expect(dbRes.rows).toHaveLength(1);
    expect(dbRes.rows[0]!.role).toBe('user');
    expect(dbRes.rows[0]!.password_hash.startsWith('$argon2id$')).toBe(true);
    expect(dbRes.rows[0]!.password_hash).not.toContain('correct-horse-battery');
  });

  it('rejects case-variant duplicate email with 409 EMAIL_TAKEN (A-04)', async () => {
    const first = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ada', email: 'Ada@Example.com', password: 'password123' });
    expect(first.status).toBe(201);

    const dup = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ada 2', email: 'ada@example.com', password: 'password123' });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('EMAIL_TAKEN');
    expect(dup.body.error.requestId).toBe(dup.headers['x-request-id']);
  });

  it('handles 20 parallel duplicate registrations cleanly with 1x201 and 19x409 (A-05)', async () => {
    const responses = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        request(app)
          .post('/api/auth/register')
          .send({ name: `User ${i}`, email: 'race@example.com', password: 'password123' }),
      ),
    );

    const statuses = responses.map((r) => r.status);
    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(statuses.filter((s) => s === 409)).toHaveLength(19);
    expect(statuses.filter((s) => s >= 500)).toHaveLength(0);
  });
});
