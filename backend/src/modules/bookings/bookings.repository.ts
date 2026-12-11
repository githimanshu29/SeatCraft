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
        const listRes = await client.query<{
          id: string;
          user_id: string;
          event_id: string;
          event_name: string;
          event_venue: string;
          event_starts_at: Date;
          tickets: number;
          unit_price_minor: number;
          total_price_minor: string;
          status: BookingStatus;
          booked_at: Date;
          cancelled_at: Date | null;
          event_started: boolean;
        }>(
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
          rows: listRes.rows.map((r) => ({
            id: r.id,
            userId: r.user_id,
            eventId: r.event_id,
            eventName: r.event_name,
            eventVenue: r.event_venue,
            eventStartsAt: r.event_starts_at,
            tickets: r.tickets,
            unitPriceMinor: r.unit_price_minor,
            totalPriceMinor: Number(r.total_price_minor),
            status: r.status,
            bookedAt: r.booked_at,
            cancelledAt: r.cancelled_at,
            eventStarted: Boolean(r.event_started),
          })),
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
        const lookup = await client.query<{ event_id: string }>(
          'SELECT event_id FROM bookings WHERE id = $1',
          [bookingId],
        );
        const eventId = lookup.rows[0]?.event_id;
        if (!eventId) {
          await client.query('ROLLBACK');
          return null;
        }

        // Canonical lock order: events FIRST, then bookings.
        const lockedEvent = await client.query<{
          id: string;
          name: string;
          venue: string;
          starts_at: Date;
        }>('SELECT id, name, venue, starts_at FROM events WHERE id = $1 FOR UPDATE', [eventId]);
        const lockedBooking = await client.query<{
          id: string;
          user_id: string;
          status: BookingStatus;
        }>('SELECT id, user_id, status FROM bookings WHERE id = $1 FOR UPDATE', [bookingId]);

        const eventRow = lockedEvent.rows[0];
        const bookingRow = lockedBooking.rows[0];
        if (!eventRow || !bookingRow) {
          await client.query('ROLLBACK');
          return null;
        }

        const updatedRes = await client.query<{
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
          `UPDATE bookings b
           SET status = 'cancelled', cancelled_at = clock_timestamp()
           FROM events e
           WHERE b.id = $1 AND b.user_id = $2 AND b.status = 'confirmed'
             AND e.id = b.event_id AND e.starts_at > clock_timestamp()
           RETURNING b.id, b.user_id, b.event_id, b.tickets, b.unit_price_minor, b.total_price_minor, b.status, b.booked_at, b.cancelled_at`,
          [bookingId, userId],
        );
        const updated = updatedRes.rows[0];
        if (!updated) {
          await client.query('ROLLBACK');
          if (bookingRow.user_id !== userId) {
            throw new AppError(403, 'FORBIDDEN', 'You can only cancel your own bookings');
          }
          if (bookingRow.status === 'cancelled') {
            throw new AppError(
              409,
              'BOOKING_ALREADY_CANCELLED',
              'Booking has already been cancelled',
            );
          }
          throw new AppError(
            409,
            'EVENT_STARTED',
            'Cannot cancel bookings for an event that has started',
          );
        }

        await restoreEventSeats(client, eventRow.id, updated.tickets);
        await client.query('COMMIT');
        return {
          id: updated.id,
          userId: updated.user_id,
          eventId: updated.event_id,
          eventName: eventRow.name,
          eventVenue: eventRow.venue,
          eventStartsAt: eventRow.starts_at,
          tickets: updated.tickets,
          unitPriceMinor: updated.unit_price_minor,
          totalPriceMinor: Number(updated.total_price_minor),
          status: updated.status,
          bookedAt: updated.booked_at,
          cancelledAt: updated.cancelled_at,
          eventStarted: false,
        };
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
