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

describe('DELETE /api/events/:id & GET /api/events — delete and upcoming list (E-17, E-19)', () => {
  let pg: StartedTestPostgres;
  let pool: Pool;
  let app: Express;
  let userToken: string;
  let adminToken: string;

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
  });

  it('DELETE enforces 401/403/400/404 and deletes event with 204 for admin (E-17)', async () => {
    const created = await request(app)
      .post('/api/events')
      .set('authorization', `Bearer ${adminToken}`)
      .send({
        code: 'DEL-001',
        name: 'Deletable Event',
        venue: 'Hall',
        category: 'concert',
        startsAt: '2027-09-01T18:00:00Z',
        ticketPrice: 100,
        seatsAvailable: 10,
      });
    const id = created.body.id as string;

    expect((await request(app).delete(`/api/events/${id}`)).status).toBe(401);
    expect(
      (await request(app).delete(`/api/events/${id}`).set('authorization', `Bearer ${userToken}`))
        .status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .delete('/api/events/bad-uuid')
          .set('authorization', `Bearer ${adminToken}`)
      ).status,
    ).toBe(400);
    expect(
      (
        await request(app)
          .delete('/api/events/00000000-0000-4000-8000-000000000000')
          .set('authorization', `Bearer ${adminToken}`)
      ).status,
    ).toBe(404);

    const del = await request(app)
      .delete(`/api/events/${id}`)
      .set('authorization', `Bearer ${adminToken}`);
    expect(del.status).toBe(204);
    const dbRow = await pool.query('SELECT id FROM events WHERE id = $1', [id]);
    expect(dbRow.rowCount).toBe(0);
  });

  it('rejects DELETE with 409 EVENT_HAS_BOOKINGS when confirmed or cancelled bookings exist (E-18, B-12, EV-12)', async () => {
    const createRes = await request(app)
      .post('/api/events')
      .set('authorization', `Bearer ${adminToken}`)
      .send({
        code: 'DEL-BKG-1',
        name: 'Booked Event',
        venue: 'Hall',
        category: 'concert',
        startsAt: '2027-09-01T18:00:00Z',
        ticketPrice: 250,
        seatsAvailable: 10,
      });
    const bookedEventId = createRes.body.id as string;

    const bookRes = await request(app)
      .post(`/api/events/${bookedEventId}/book`)
      .set('authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    expect(bookRes.status).toBe(201);

    const delWithConfirmed = await request(app)
      .delete(`/api/events/${bookedEventId}`)
      .set('authorization', `Bearer ${adminToken}`);
    expect(delWithConfirmed.status).toBe(409);
    expect(delWithConfirmed.body.error.code).toBe('EVENT_HAS_BOOKINGS');

    await pool.query(
      "UPDATE bookings SET status = 'cancelled', cancelled_at = now() WHERE id = $1",
      [bookRes.body.id],
    );
    const delWithCancelled = await request(app)
      .delete(`/api/events/${bookedEventId}`)
      .set('authorization', `Bearer ${adminToken}`);
    expect(delWithCancelled.status).toBe(409);
    expect(delWithCancelled.body.error.code).toBe('EVENT_HAS_BOOKINGS');

    const stillExists = await pool.query('SELECT id FROM events WHERE id = $1', [bookedEventId]);
    expect(stillExists.rowCount).toBe(1);
  });

  it('GET /api/events requires auth, returns upcoming events ordered with pagination, and rejects bad bounds (E-19)', async () => {
    expect((await request(app).get('/api/events')).status).toBe(401);

    await pool.query(
      `INSERT INTO events (code, name, venue, category, starts_at, ticket_price_minor, seats_available)
       VALUES
         ('PAST-1', 'Past Event', 'Old Venue', 'concert', now() - interval '1 hour', 1000, 10),
         ('NOW-1', 'Now Boundary', 'Gate', 'sports', now(), 1000, 10),
         ('FUT-2', 'Later Event', 'Venue B', 'theatre', now() + interval '2 days', 2000, 20),
         ('FUT-1', 'Sooner Event', 'Venue A', 'conference', now() + interval '1 day', 1500, 0)`,
    );

    const page1 = await request(app)
      .get('/api/events?page=1&pageSize=1')
      .set('authorization', `Bearer ${userToken}`);
    expect(page1.status).toBe(200);
    expect(page1.body.page).toBe(1);
    expect(page1.body.pageSize).toBe(1);
    expect(page1.body.total).toBe(2);
    expect(page1.body.data).toHaveLength(1);
    expect(page1.body.data[0].code).toBe('FUT-1');
    expect(page1.body.data[0].status).toBe('sold_out');

    const emptyPage = await request(app)
      .get('/api/events?page=5&pageSize=12')
      .set('authorization', `Bearer ${userToken}`);
    expect(emptyPage.status).toBe(200);
    expect(emptyPage.body).toEqual({ data: [], page: 5, pageSize: 12, total: 2 });

    for (const q of ['pageSize=0', 'pageSize=51', 'page=0', 'pageSize=abc']) {
      const bad = await request(app)
        .get(`/api/events?${q}`)
        .set('authorization', `Bearer ${userToken}`);
      expect(bad.status).toBe(400);
      expect(bad.body.error.code).toBe('VALIDATION_ERROR');
    }
  });
});
