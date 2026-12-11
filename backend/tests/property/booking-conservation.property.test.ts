import fc from 'fast-check';
import type { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { closeDbPool, createDbPool } from '../../src/db/client.js';
import { runMigrations } from '../../src/db/migrate.js';
import { createBookingsRepository } from '../../src/modules/bookings/bookings.repository.js';
import { createEventsRepository } from '../../src/modules/events/events.repository.js';
import { AppError } from '../../src/shared/errors.js';
import { startPostgresContainer, type StartedTestPostgres } from '../helpers/pg-container.js';

type Op =
  | { type: 'book'; tickets: number }
  | { type: 'add'; seats: number }
  | { type: 'cancel'; indexHint: number };

describe('Booking & cancellation conservation property (B-11, C-09, CN-07, I1..I5)', () => {
  let pg: StartedTestPostgres;
  let pool: Pool;
  let userId: string;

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
    const u = await pool.query<{ id: string }>(
      "INSERT INTO users (name, email, password_hash) VALUES ('Prop User', 'prop@example.com', 'hash') RETURNING id",
    );
    userId = u.rows[0]!.id;
  });

  it('maintains I1-I5 invariants across arbitrary book/cancel/add-seats sequences in PostgreSQL', async () => {
    const eventsRepo = createEventsRepository(pool);
    const bookingsRepo = createBookingsRepository(pool);

    const opArb: fc.Arbitrary<Op> = fc.oneof(
      fc.record({ type: fc.constant('book' as const), tickets: fc.integer({ min: 1, max: 12 }) }),
      fc.record({ type: fc.constant('add' as const), seats: fc.integer({ min: 1, max: 10 }) }),
      fc.record({
        type: fc.constant('cancel' as const),
        indexHint: fc.integer({ min: 0, max: 20 }),
      }),
    );

    let seq = 0;

    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 0, max: 20 }),
        fc.array(opArb, { minLength: 6, maxLength: 10 }),
        async (initialSeats, ops) => {
          seq += 1;
          const evt = await eventsRepo.createEvent({
            code: `SC-PROP-${seq}`,
            name: 'Property Show',
            venue: 'Hall',
            category: 'concert',
            startsAt: new Date('2027-11-01T18:00:00Z'),
            ticketPriceMinor: 34950,
            seatsAvailable: initialSeats,
          });

          let addedTotal = 0;
          let expectedSeats = initialSeats;
          const knownBookings: Array<{ id: string; tickets: number; cancelled: boolean }> = [];

          for (const op of ops) {
            if (op.type === 'add') {
              await eventsRepo.addSeats(evt.id, op.seats);
              addedTotal += op.seats;
              expectedSeats += op.seats;
            } else if (op.type === 'book') {
              if (op.tickets <= expectedSeats) {
                const row = await bookingsRepo.createBooking(userId, evt.id, op.tickets);
                expect(row).not.toBeNull();
                expect(row!.totalPriceMinor).toBe(row!.unitPriceMinor * op.tickets);
                knownBookings.push({ id: row!.id, tickets: op.tickets, cancelled: false });
                expectedSeats -= op.tickets;
              } else {
                await expect(
                  bookingsRepo.createBooking(userId, evt.id, op.tickets),
                ).rejects.toThrow(AppError);
              }
            } else if (knownBookings.length > 0) {
              const target = knownBookings[op.indexHint % knownBookings.length]!;
              if (!target.cancelled) {
                const cancelled = await bookingsRepo.cancelBooking(userId, target.id);
                expect(cancelled?.status).toBe('cancelled');
                target.cancelled = true;
                expectedSeats += target.tickets;
              } else {
                await expect(bookingsRepo.cancelBooking(userId, target.id)).rejects.toThrow(
                  AppError,
                );
              }
            }

            const dbState = await pool.query<{ seats_available: number; confirmed: string }>(
              `SELECT e.seats_available,
                      (SELECT COALESCE(SUM(b.tickets), 0) FROM bookings b WHERE b.event_id = e.id AND b.status = 'confirmed') AS confirmed
               FROM events e WHERE e.id = $1`,
              [evt.id],
            );
            const actualSeats = dbState.rows[0]!.seats_available;
            const confirmedSum = Number(dbState.rows[0]!.confirmed);
            expect(actualSeats).toBeGreaterThanOrEqual(0);
            expect(actualSeats).toBe(expectedSeats);
            expect(actualSeats + confirmedSum).toBe(initialSeats + addedTotal);
          }
        },
      ),
      { seed: 20261211, numRuns: 15 },
    );
  });
});
