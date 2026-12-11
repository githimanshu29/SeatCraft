import type { Express } from 'express';
import type { Pool } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { closeDbPool, createDbPool } from '../../src/db/client.js';
import { runMigrations } from '../../src/db/migrate.js';
import { startPostgresContainer, type StartedTestPostgres } from '../helpers/pg-container.js';
import { createTestEnv } from '../helpers/test-env.js';

describe('GET /api/events/search — SQL filters, escaping, time rule & pagination (S-01..S-03, S-07..S-09)', () => {
  let pg: StartedTestPostgres;
  let pool: Pool;
  let app: Express;
  let userToken: string;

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
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Searcher', email: 'searcher@example.com', password: 'password123' });
    userToken = reg.body.token as string;

    await pool.query(
      `INSERT INTO events (code, name, venue, category, starts_at, ticket_price_minor, seats_available)
       VALUES
         ('EVT-PAST', 'Jazz Night Retro', 'Blue Note Hall', 'concert', '2020-01-10T18:00:00Z', 50000, 10),
         ('EVT-UP-1', 'Jazz Night Live', 'Indie 100% Club_A\\B', 'concert', '2027-06-01T18:00:00Z', 150000, 25),
         ('EVT-UP-2', '100% Pure Tech_Conf', 'Grand Expo Hall', 'conference', '2027-07-01T10:00:00Z', 250000, 0),
         ('EVT-UP-3', 'Championship Finals', 'National Stadium', 'sports', '2027-08-01T19:00:00Z', 80000, 50)`,
    );
  });

  it('filters case-insensitively by name/venue, escapes %, _, \\ literally, and defaults to upcoming (S-01..S-03, S-07)', async () => {
    expect((await request(app).get('/api/events/search')).status).toBe(401);

    const byName = await request(app)
      .get('/api/events/search?name=jazz')
      .set('authorization', `Bearer ${userToken}`);
    expect(byName.status).toBe(200);
    expect(byName.body.data.map((e: { code: string }) => e.code)).toEqual(['EVT-UP-1']);

    const pctMatch = await request(app)
      .get('/api/events/search')
      .query({ name: '100%' })
      .set('authorization', `Bearer ${userToken}`);
    expect(pctMatch.status).toBe(200);
    expect(pctMatch.body.data.map((e: { code: string }) => e.code)).toEqual(['EVT-UP-2']);

    const slashVenue = await request(app)
      .get('/api/events/search')
      .query({ venue: '_A\\B' })
      .set('authorization', `Bearer ${userToken}`);
    expect(slashVenue.status).toBe(200);
    expect(slashVenue.body.data.map((e: { code: string }) => e.code)).toEqual(['EVT-UP-1']);
  });

  it('includes past events with dateFrom, composes AND filters, and paginates with filtered total (S-07..S-09)', async () => {
    const withPast = await request(app)
      .get('/api/events/search')
      .query({ name: 'jazz', dateFrom: '2020-01-01T00:00:00Z' })
      .set('authorization', `Bearer ${userToken}`);
    expect(withPast.status).toBe(200);
    expect(withPast.body.data).toMatchObject([
      { code: 'EVT-PAST', status: 'started', bookable: false },
      { code: 'EVT-UP-1', status: 'open', bookable: true },
    ]);

    const combined = await request(app)
      .get('/api/events/search')
      .query({ category: 'concert', minPrice: '1000', maxPrice: '2000' })
      .set('authorization', `Bearer ${userToken}`);
    expect(combined.status).toBe(200);
    expect(combined.body.data.map((e: { code: string }) => e.code)).toEqual(['EVT-UP-1']);
    expect(combined.body.total).toBe(1);

    const empty = await request(app)
      .get('/api/events/search')
      .query({ category: 'theatre' })
      .set('authorization', `Bearer ${userToken}`);
    expect(empty.status).toBe(200);
    expect(empty.body).toEqual({ data: [], page: 1, pageSize: 20, total: 0 });

    const paged = await request(app)
      .get('/api/events/search?page=1&pageSize=2')
      .set('authorization', `Bearer ${userToken}`);
    expect(paged.status).toBe(200);
    expect(paged.body.data.map((e: { code: string }) => e.code)).toEqual(['EVT-UP-1', 'EVT-UP-2']);
    expect(paged.body).toMatchObject({ page: 1, pageSize: 2, total: 3 });
  });
});
