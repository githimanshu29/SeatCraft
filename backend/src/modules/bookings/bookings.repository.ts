import type { Pool, PoolClient } from 'pg';
import { AppError } from '../../shared/errors.js';

export type BookingStatus = 'confirmed' | 'cancelled';

export interface BookingRow {
  id: string;
  userId: string;
  eventId: string;
  eventName: string;
  eventVenue: string;
  eventStartsAt: Date;
  tickets: number;
  unitPriceMinor: number;
  totalPriceMinor: number;
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt: Date | null;
  eventStarted: boolean;
}

export interface InsertBookingParams {
  userId: string;
  eventId: string;
  tickets: number;
  unitPriceMinor: number;
  totalPriceMinor: number;
  eventName: string;
  eventVenue: string;
  eventStartsAt: Date;
}

export interface BookingsRepositoryDeps {
  insertBookingRow?: (client: PoolClient, params: InsertBookingParams) => Promise<BookingRow>;
}

async function defaultInsertBookingRow(
  client: PoolClient,
  params: InsertBookingParams,
): Promise<BookingRow> {
  const { rows } = await client.query<{
    id: string;
    user_id: string;
    event_id: string;
    tickets: number;
    unit_price_minor: number;
    total_price_minor: string;
    status: BookingStatus;
    booked_at: Date;
    cancelled_at: Date | null;
  }>(
    `INSERT INTO bookings (user_id, event_id, tickets, unit_price_minor, total_price_minor, booked_at)
     VALUES ($1, $2, $3, $4, $5::bigint, clock_timestamp())
     RETURNING id, user_id, event_id, tickets, unit_price_minor, total_price_minor, status, booked_at, cancelled_at`,
    [params.userId, params.eventId, params.tickets, params.unitPriceMinor, params.totalPriceMinor],
  );
  const b = rows[0];
  if (!b) throw new Error('Booking insert returned no row');
  return {
    id: b.id,
    userId: b.user_id,
    eventId: b.event_id,
    eventName: params.eventName,
    eventVenue: params.eventVenue,
    eventStartsAt: params.eventStartsAt,
    tickets: b.tickets,
    unitPriceMinor: b.unit_price_minor,
    totalPriceMinor: Number(b.total_price_minor),
    status: b.status,
    bookedAt: b.booked_at,
    cancelledAt: b.cancelled_at,
    eventStarted: false,
  };
}

/** Creates PostgreSQL-backed transactional operations for bookings. */
export function createBookingsRepository(pool: Pool, deps?: BookingsRepositoryDeps) {
  const insertBookingRow = deps?.insertBookingRow ?? defaultInsertBookingRow;

  return {
    async createBooking(
      userId: string,
      eventId: string,
      tickets: number,
    ): Promise<BookingRow | null> {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const locked = await client.query<{
          id: string;
          name: string;
          venue: string;
          starts_at: Date;
          ticket_price_minor: number;
        }>(
          'SELECT id, name, venue, starts_at, ticket_price_minor FROM events WHERE id = $1 FOR UPDATE',
          [eventId],
        );
        const event = locked.rows[0];
        if (!event) {
          await client.query('ROLLBACK');
          return null;
        }

        const updated = await client.query<{ ticket_price_minor: number }>(
          `UPDATE events
           SET seats_available = seats_available - $2, updated_at = clock_timestamp()
           WHERE id = $1 AND starts_at > clock_timestamp() AND seats_available::bigint >= $2::bigint
           RETURNING ticket_price_minor`,
          [eventId, tickets],
        );
        const reserved = updated.rows[0];
        if (!reserved) {
          const check = await client.query<{ started: boolean }>(
            'SELECT (starts_at <= clock_timestamp()) AS started FROM events WHERE id = $1',
            [eventId],
          );
          await client.query('ROLLBACK');
          if (check.rows[0]?.started) {
            throw new AppError(
              409,
              'EVENT_STARTED',
              'Cannot book tickets for an event that has started',
            );
          }
          throw new AppError(
            409,
            'INSUFFICIENT_SEATS',
            'Not enough seats available for this event',
          );
        }

        const booking = await insertBookingRow(client, {
          userId,
          eventId,
          tickets,
          unitPriceMinor: reserved.ticket_price_minor,
          totalPriceMinor: reserved.ticket_price_minor * tickets,
          eventName: event.name,
          eventVenue: event.venue,
          eventStartsAt: event.starts_at,
        });
        await client.query('COMMIT');
        return booking;
      } catch (err) {
        await client.query('ROLLBACK').catch(() => undefined);
        throw err;
      } finally {
        client.release();
      }
    },
  };
}

export type BookingsRepository = ReturnType<typeof createBookingsRepository>;
