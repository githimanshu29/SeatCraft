import fc from 'fast-check';
import type { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeDbPool, createDbPool } from '../../src/db/client.js';
import { runMigrations } from '../../src/db/migrate.js';
import { createEventsRepository } from '../../src/modules/events/events.repository.js';
import { EVENT_CATEGORIES, type EventCategory } from '../../src/modules/events/events.schema.js';
import { startPostgresContainer, type StartedTestPostgres } from '../helpers/pg-container.js';

interface SeedRow {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: Date;
  ticketPriceMinor: number;
}

const SEEDS: SeedRow[] = [
  {
    code: 'P-1',
    name: 'Jazz Night',
    venue: 'Blue Hall',
    category: 'concert',
    startsAt: new Date('2020-02-01T18:00:00Z'),
    ticketPriceMinor: 500_00,
  },
  {
    code: 'P-2',
    name: '100% Jazz',
    venue: 'Indie_A\\B',
    category: 'concert',
    startsAt: new Date('2027-05-01T18:00:00Z'),
    ticketPriceMinor: 1000_00,
  },
  {
    code: 'P-3',
    name: 'Tech_Conf',
    venue: 'Grand Expo',
    category: 'conference',
    startsAt: new Date('2027-06-01T10:00:00Z'),
    ticketPriceMinor: 2500_00,
  },
  {
    code: 'P-4',
    name: 'Cup Final',
    venue: 'Main Dome',
    category: 'sports',
    startsAt: new Date('2027-07-01T19:00:00Z'),
    ticketPriceMinor: 800_00,
  },
  {
    code: 'P-5',
    name: 'Hamlet',
    venue: 'Globe_%_Stage',
    category: 'theatre',
    startsAt: new Date('2027-08-01T20:00:00Z'),
    ticketPriceMinor: 1500_00,
  },
];

describe('event search filter invariants (E-EVT-03, S-08)', () => {
  let pg: StartedTestPostgres;
  let pool: Pool;
  let dbNowMs = 0;

  beforeAll(async () => {
    pg = await startPostgresContainer();
    pool = createDbPool(pg.connectionUri, 5);
    await runMigrations(pool);
    for (const r of SEEDS) {
      await pool.query(
        `INSERT INTO events (code, name, venue, category, starts_at, ticket_price_minor, seats_available)
         VALUES ($1, $2, $3, $4, $5, $6, 20)`,
        [r.code, r.name, r.venue, r.category, r.startsAt.toISOString(), r.ticketPriceMinor],
      );
    }
    dbNowMs = (await createEventsRepository(pool).getDbNow()).getTime();
  }, 90_000);

  afterAll(async () => {
    await closeDbPool(pool);
    await pg?.stop();
  });

  it('matches reference AND-composition, literal escaping, and subset monotonicity across filter combinations', async () => {
    const repo = createEventsRepository(pool);
    const opt = <T>(arb: fc.Arbitrary<T>) => fc.option(arb, { nil: undefined });

    await fc.assert(
      fc.asyncProperty(
        fc.record({
          name: opt(fc.constantFrom('jazz', '100%', '_conf', 'ham')),
          venue: opt(fc.constantFrom('hall', '_A\\B', '_%_')),
          category: opt(fc.constantFrom(...EVENT_CATEGORIES)),
          pricePair: opt(
            fc.tuple(
              fc.integer({ min: 400_00, max: 3000_00 }),
              fc.integer({ min: 400_00, max: 3000_00 }),
            ),
          ),
          datePair: opt(
            fc.tuple(
              fc.constantFrom(
                new Date('2020-01-01T00:00:00Z'),
                new Date('2027-05-01T18:00:00Z'),
                new Date('2027-07-01T19:00:00Z'),
              ),
              fc.constantFrom(new Date('2027-06-01T10:00:00Z'), new Date('2027-09-01T00:00:00Z')),
            ),
          ),
        }),
        async (raw) => {
          const [p1, p2] = raw.pricePair ?? [];
          const minPriceMinor = p1 !== undefined && p2 !== undefined ? Math.min(p1, p2) : undefined;
          const maxPriceMinor = p1 !== undefined && p2 !== undefined ? Math.max(p1, p2) : undefined;
          const [d1, d2] = raw.datePair ?? [];
          const dateFrom = d1 !== undefined && d2 !== undefined ? (d1 <= d2 ? d1 : d2) : undefined;
          const dateTo = d1 !== undefined && d2 !== undefined ? (d1 <= d2 ? d2 : d1) : undefined;

          const res = await repo.searchEvents({
            name: raw.name,
            venue: raw.venue,
            category: raw.category,
            minPriceMinor,
            maxPriceMinor,
            dateFrom,
            dateTo,
            page: 1,
            pageSize: 50,
          });

          const expected = SEEDS.filter(
            (e) =>
              (dateFrom ? e.startsAt >= dateFrom : e.startsAt.getTime() > dbNowMs) &&
              (!dateTo || e.startsAt <= dateTo) &&
              (!raw.name || e.name.toLowerCase().includes(raw.name.toLowerCase())) &&
              (!raw.venue || e.venue.toLowerCase().includes(raw.venue.toLowerCase())) &&
              (!raw.category || e.category === raw.category) &&
              (minPriceMinor === undefined || e.ticketPriceMinor >= minPriceMinor) &&
              (maxPriceMinor === undefined || e.ticketPriceMinor <= maxPriceMinor),
          ).map((e) => e.code);

          expect(res.rows.map((r) => r.code)).toEqual(expected);
          expect(res.total).toBe(expected.length);

          if (raw.category === undefined) {
            const narrowed = await repo.searchEvents({
              name: raw.name,
              venue: raw.venue,
              category: 'concert',
              minPriceMinor,
              maxPriceMinor,
              dateFrom,
              dateTo,
              page: 1,
              pageSize: 50,
            });
            expect(narrowed.total).toBeLessThanOrEqual(res.total);
            const fullCodes = new Set(res.rows.map((r) => r.code));
            for (const row of narrowed.rows) {
              expect(fullCodes.has(row.code)).toBe(true);
            }
          }
        },
      ),
      { seed: 20261211, numRuns: 40 },
    );
  });
});
