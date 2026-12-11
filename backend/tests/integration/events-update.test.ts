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

const baseEvent = {
  code: 'SC-201',
  name: 'Original Show',
  venue: 'City Hall',
  category: 'theatre',
  startsAt: '2027-08-10T18:00:00Z',
  ticketPrice: 750,
  seatsAvailable: 120,
};

describe('PUT /api/events/:id — update, guards, scoped uniqueness & mass-assignment strip (E-09..E-12)', () => {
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
      .send(baseEvent);
    eventId = created.body.id as string;
  });

  it('rejects missing token with 401 and regular user with 403 (E-12)', async () => {
    const anon = await request(app).put(`/api/events/${eventId}`).send({ name: 'Hacked' });
    expect(anon.status).toBe(401);
    expect(anon.body.error.code).toBe('UNAUTHENTICATED');

    const forbidden = await request(app)
      .put(`/api/events/${eventId}`)
      .set('authorization', `Bearer ${userToken}`)
      .send({ name: 'Hacked' });
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN');
  });

  it('rejects bad UUID, empty/seats-only payload, and past startsAt with 400; unknown UUID with 404 (E-09)', async () => {
    const badId = await request(app)
      .put('/api/events/not-a-uuid')
      .set('authorization', `Bearer ${adminToken}`)
      .send({ name: 'Updated' });
    expect(badId.status).toBe(400);
    expect(badId.body.error.code).toBe('VALIDATION_ERROR');

    for (const payload of [{}, { seatsAvailable: 999 }]) {
      const empty = await request(app)
        .put(`/api/events/${eventId}`)
        .set('authorization', `Bearer ${adminToken}`)
        .send(payload);
      expect(empty.status).toBe(400);
      expect(empty.body.error.code).toBe('VALIDATION_ERROR');
    }

    const past = await request(app)
      .put(`/api/events/${eventId}`)
      .set('authorization', `Bearer ${adminToken}`)
      .send({ startsAt: new Date(Date.now() - 60_000).toISOString() });
    expect(past.status).toBe(400);

    const missing = await request(app)
      .put('/api/events/00000000-0000-4000-8000-000000000000')
      .set('authorization', `Bearer ${adminToken}`)
      .send({ name: 'Updated' });
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('NOT_FOUND');
  });

  it('partially updates, strips seatsAvailable/id, allows own code, and rejects other code with 409 (E-10, E-11)', async () => {
    await request(app)
      .post('/api/events')
      .set('authorization', `Bearer ${adminToken}`)
      .send({ ...baseEvent, code: 'SC-202', name: 'Other Show' });

    const partial = await request(app)
      .put(`/api/events/${eventId}`)
      .set('authorization', `Bearer ${adminToken}`)
      .send({
        code: 'sc-201',
        name: 'Updated Show',
        ticketPrice: 999.25,
        seatsAvailable: 999,
        id: '11111111-1111-4111-8111-111111111111',
      });

    expect(partial.status).toBe(200);
    expect(partial.body).toMatchObject({
      id: eventId,
      code: 'SC-201',
      name: 'Updated Show',
      ticketPrice: 999.25,
      seatsAvailable: 120,
      status: 'open',
      bookable: true,
    });

    const dupCode = await request(app)
      .put(`/api/events/${eventId}`)
      .set('authorization', `Bearer ${adminToken}`)
      .send({ code: 'sc-202' });
    expect(dupCode.status).toBe(409);
    expect(dupCode.body.error.code).toBe('EVENT_CODE_TAKEN');
  });
});
