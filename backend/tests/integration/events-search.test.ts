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
    expect(empty.body).toEqual({ data: [], page: 1, pageSize: 12, total: 0 });

    const paged = await request(app)
      .get('/api/events/search?page=1&pageSize=2')
      .set('authorization', `Bearer ${userToken}`);
    expect(paged.status).toBe(200);
    expect(paged.body.data.map((e: { code: string }) => e.code)).toEqual(['EVT-UP-1', 'EVT-UP-2']);
    expect(paged.body).toMatchObject({ page: 1, pageSize: 2, total: 3 });
  });

  it('handles minPrice/maxPrice/equal bounds, inclusive dateTo offsets & upcoming fallback (S-05, S-06)', async () => {
    const minOnly = await request(app)
      .get('/api/events/search?minPrice=1500')
      .set('authorization', `Bearer ${userToken}`);
    expect(minOnly.status).toBe(200);
    expect(minOnly.body.data.map((e: { code: string }) => e.code)).toEqual([
      'EVT-UP-1',
      'EVT-UP-2',
    ]);

    const maxOnly = await request(app)
      .get('/api/events/search?maxPrice=800')
      .set('authorization', `Bearer ${userToken}`);
    expect(maxOnly.status).toBe(200);
    expect(maxOnly.body.data.map((e: { code: string }) => e.code)).toEqual(['EVT-UP-3']);

    const equalPrice = await request(app)
      .get('/api/events/search?minPrice=1500&maxPrice=1500')
      .set('authorization', `Bearer ${userToken}`);
    expect(equalPrice.status).toBe(200);
    expect(equalPrice.body.data.map((e: { code: string }) => e.code)).toEqual(['EVT-UP-1']);

    const tzDateTo = await request(app)
      .get('/api/events/search')
      .query({ dateTo: '2027-07-01T15:30:00+05:30' })
      .set('authorization', `Bearer ${userToken}`);
    expect(tzDateTo.status).toBe(200);
    expect(tzDateTo.body.data.map((e: { code: string }) => e.code)).toEqual([
      'EVT-UP-1',
      'EVT-UP-2',
    ]);

    const exactPast = await request(app)
      .get('/api/events/search')
      .query({ dateFrom: '2020-01-10T18:00:00Z', dateTo: '2020-01-10T18:00:00Z' })
      .set('authorization', `Bearer ${userToken}`);
    expect(exactPast.status).toBe(200);
    expect(exactPast.body.data.map((e: { code: string }) => e.code)).toEqual(['EVT-PAST']);
  });

  it('handles unicode matching, ignores whitespace filters, rejects >100 chars and combines all 7 filters (S-08, S-10)', async () => {
    await pool.query(
      `INSERT INTO events (code, name, venue, category, starts_at, ticket_price_minor, seats_available)
       VALUES ('EVT-UNI', 'Café Orléans Live', 'Théâtre du Châtelet', 'theatre', '2027-09-10T18:00:00Z', 120000, 15)`,
    );

    const unicode = await request(app)
      .get('/api/events/search')
      .query({ name: 'CAFÉ' })
      .set('authorization', `Bearer ${userToken}`);
    expect(unicode.status).toBe(200);
    expect(unicode.body.data.map((e: { code: string }) => e.code)).toEqual(['EVT-UNI']);

    const blankIgnored = await request(app)
      .get('/api/events/search')
      .query({ name: '   ', venue: '  ' })
      .set('authorization', `Bearer ${userToken}`);
    expect(blankIgnored.status).toBe(200);
    expect(blankIgnored.body.total).toBe(4);

    const tooLong = await request(app)
      .get('/api/events/search')
      .query({ name: 'x'.repeat(101) })
      .set('authorization', `Bearer ${userToken}`);
    expect(tooLong.status).toBe(400);
    expect(tooLong.body.error.code).toBe('VALIDATION_ERROR');

    const allSeven = await request(app)
      .get('/api/events/search')
      .query({
        name: 'orléans',
        venue: 'théâtre',
        category: 'theatre',
        minPrice: '1200',
        maxPrice: '1200',
        dateFrom: '2027-09-01T00:00:00Z',
        dateTo: '2027-09-30T23:59:59Z',
      })
      .set('authorization', `Bearer ${userToken}`);
    expect(allSeven.status).toBe(200);
    expect(allSeven.body.data.map((e: { code: string }) => e.code)).toEqual(['EVT-UNI']);
  });
});
