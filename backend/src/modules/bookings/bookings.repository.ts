import type { Pool, PoolClient } from 'pg';
import { AppError } from '../../shared/errors.js';
import type { PaginationQuery } from '../../shared/pagination.js';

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
  restoreEventSeats?: (
    client: PoolClient,
    eventId: string,
    seatsToRestore: number,
  ) => Promise<void>;
}

interface RawBookingColumns {
  id: string;
  user_id: string;
  event_id: string;
  tickets: number;
  unit_price_minor: number;
  total_price_minor: string;
  status: BookingStatus;
  booked_at: Date;
  cancelled_at: Date | null;
}

interface LockedEventSummary {
  id: string;
  name: string;
  venue: string;
  starts_at: Date;
}

interface LockedBookingSummary {
  id: string;
  user_id: string;
  status: BookingStatus;
}

function mapBookingRow(
  row: RawBookingColumns,
  eventMeta: { name: string; venue: string; startsAt: Date; started: boolean },
): BookingRow {
  return {
    id: row.id,
    userId: row.user_id,
    eventId: row.event_id,
    eventName: eventMeta.name,
    eventVenue: eventMeta.venue,
    eventStartsAt: eventMeta.startsAt,
    tickets: row.tickets,
    unitPriceMinor: row.unit_price_minor,
    totalPriceMinor: Number(row.total_price_minor),
    status: row.status,
    bookedAt: row.booked_at,
    cancelledAt: row.cancelled_at,
    eventStarted: eventMeta.started,
  };
}

async function defaultRestoreEventSeats(
  client: PoolClient,
  eventId: string,
  seatsToRestore: number,
): Promise<void> {
  await client.query(
    'UPDATE events SET seats_available = seats_available + $2, updated_at = clock_timestamp() WHERE id = $1',
    [eventId, seatsToRestore],
  );
}

async function defaultInsertBookingRow(
  client: PoolClient,
  params: InsertBookingParams,
): Promise<BookingRow> {
  const { rows } = await client.query<RawBookingColumns>(
    `INSERT INTO bookings (user_id, event_id, tickets, unit_price_minor, total_price_minor, booked_at)
     VALUES ($1, $2, $3, $4, $5::bigint, clock_timestamp())
     RETURNING id, user_id, event_id, tickets, unit_price_minor, total_price_minor, status, booked_at, cancelled_at`,
    [params.userId, params.eventId, params.tickets, params.unitPriceMinor, params.totalPriceMinor],
  );
  const b = rows[0];
  if (!b) throw new Error('Booking insert returned no row');
  return mapBookingRow(b, {
    name: params.eventName,
    venue: params.eventVenue,
    startsAt: params.eventStartsAt,
    started: false,
  });
}

async function lookupBookingEventId(
  client: PoolClient,
  bookingId: string,
): Promise<string | undefined> {
  const lookup = await client.query<{ event_id: string }>(
    'SELECT event_id FROM bookings WHERE id = $1',
    [bookingId],
  );
  return lookup.rows[0]?.event_id;
}

async function lockEventAndBooking(
  client: PoolClient,
  eventId: string,
  bookingId: string,
): Promise<{ eventRow: LockedEventSummary; bookingRow: LockedBookingSummary } | null> {
  // Canonical lock order: events FIRST, then bookings.
  const lockedEvent = await client.query<LockedEventSummary>(
    'SELECT id, name, venue, starts_at FROM events WHERE id = $1 FOR UPDATE',
    [eventId],
  );
  const lockedBooking = await client.query<LockedBookingSummary>(
    'SELECT id, user_id, status FROM bookings WHERE id = $1 FOR UPDATE',
    [bookingId],
  );

  const eventRow = lockedEvent.rows[0];
  const bookingRow = lockedBooking.rows[0];
  if (!eventRow || !bookingRow) {
    return null;
  }
  return { eventRow, bookingRow };
}

async function executeGuardedCancelUpdate(
  client: PoolClient,
  bookingId: string,
  userId: string,
): Promise<RawBookingColumns | undefined> {
  const updatedRes = await client.query<RawBookingColumns>(
    `UPDATE bookings b
     SET status = 'cancelled', cancelled_at = clock_timestamp()
     FROM events e
     WHERE b.id = $1 AND b.user_id = $2 AND b.status = 'confirmed'
       AND e.id = b.event_id AND e.starts_at > clock_timestamp()
     RETURNING b.id, b.user_id, b.event_id, b.tickets, b.unit_price_minor, b.total_price_minor, b.status, b.booked_at, b.cancelled_at`,
    [bookingId, userId],
  );
  return updatedRes.rows[0];
}

function throwCancelConflictError(bookingRow: LockedBookingSummary, userId: string): never {
  if (bookingRow.user_id !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'You can only cancel your own bookings');
  }
  if (bookingRow.status === 'cancelled') {
    throw new AppError(409, 'BOOKING_ALREADY_CANCELLED', 'Booking has already been cancelled');
  }
  throw new AppError(409, 'EVENT_STARTED', 'Cannot cancel bookings for an event that has started');
}

/** Creates PostgreSQL-backed transactional operations for bookings. */
export function createBookingsRepository(pool: Pool, deps?: BookingsRepositoryDeps) {
  const insertBookingRow = deps?.insertBookingRow ?? defaultInsertBookingRow;
  const restoreEventSeats = deps?.restoreEventSeats ?? defaultRestoreEventSeats;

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

    async listUserBookings(
      userId: string,
      { page, pageSize }: PaginationQuery,
    ): Promise<{ rows: BookingRow[]; total: number }> {
      const client = await pool.connect();
      try {
        await client.query('BEGIN READ ONLY');
        const countRes = await client.query<{ total: string }>(
          'SELECT COUNT(*) AS total FROM bookings WHERE user_id = $1',
          [userId],
        );
        const listRes = await client.query<
          RawBookingColumns & {
            event_name: string;
            event_venue: string;
            event_starts_at: Date;
            event_started: boolean;
          }
        >(
          `SELECT
             b.id,
             b.user_id,
             b.event_id,
             e.name AS event_name,
             e.venue AS event_venue,
             e.starts_at AS event_starts_at,
             b.tickets,
             b.unit_price_minor,
             b.total_price_minor,
             b.status,
             b.booked_at,
             b.cancelled_at,
             (e.starts_at <= now()) AS event_started
           FROM bookings b
           INNER JOIN events e ON e.id = b.event_id
           WHERE b.user_id = $1
           ORDER BY b.booked_at DESC, b.id DESC
           LIMIT $2 OFFSET $3`,
          [userId, pageSize, (page - 1) * pageSize],
        );
        await client.query('COMMIT');
        return {
          rows: listRes.rows.map((r) =>
            mapBookingRow(r, {
              name: r.event_name,
              venue: r.event_venue,
              startsAt: r.event_starts_at,
              started: Boolean(r.event_started),
            }),
          ),
          total: Number(countRes.rows[0]?.total ?? 0),
        };
      } catch (err) {
        await client.query('ROLLBACK').catch(() => undefined);
        throw err;
      } finally {
        client.release();
      }
    },

    async cancelBooking(userId: string, bookingId: string): Promise<BookingRow | null> {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const eventId = await lookupBookingEventId(client, bookingId);
        if (!eventId) {
          await client.query('ROLLBACK');
          return null;
        }

        const locked = await lockEventAndBooking(client, eventId, bookingId);
        if (!locked) {
          await client.query('ROLLBACK');
          return null;
        }

        const updated = await executeGuardedCancelUpdate(client, bookingId, userId);
        if (!updated) {
          throwCancelConflictError(locked.bookingRow, userId);
        }

        await restoreEventSeats(client, locked.eventRow.id, updated.tickets);
        await client.query('COMMIT');
        return mapBookingRow(updated, {
          name: locked.eventRow.name,
          venue: locked.eventRow.venue,
          startsAt: locked.eventRow.starts_at,
          started: false,
        });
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
