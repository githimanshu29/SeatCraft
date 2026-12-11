import { and, asc, count, eq, gt, lte, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import type { Pool } from 'pg';
import { isUniqueViolation } from '../../db/postgres-errors.js';
import { events } from '../../db/schema.js';
import { AppError } from '../../shared/errors.js';
import type { PaginationQuery } from '../../shared/pagination.js';
import { MAX_SEATS_AVAILABLE, type EventCategory } from './events.schema.js';

export interface EventRow {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: Date;
  ticketPriceMinor: number;
  seatsAvailable: number;
  started: boolean;
}

export interface CreateEventRecord {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: Date;
  ticketPriceMinor: number;
  seatsAvailable: number;
}

export type UpdateEventRecord = Partial<Omit<CreateEventRecord, 'seatsAvailable'>>;

const eventSelectColumns = {
  id: events.id,
  code: events.code,
  name: events.name,
  venue: events.venue,
  category: events.category,
  startsAt: events.startsAt,
  ticketPriceMinor: events.ticketPriceMinor,
  seatsAvailable: events.seatsAvailable,
  started: sql<boolean>`${events.startsAt} <= clock_timestamp()`,
};

function mapEventRow(row: {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: Date;
  ticketPriceMinor: number;
  seatsAvailable: number;
  started: boolean;
}): EventRow {
  return {
    ...row,
    category: row.category as EventCategory,
    started: Boolean(row.started),
  };
}

/** Creates PostgreSQL-backed persistence operations for events. */
export function createEventsRepository(pool: Pool) {
  const db = drizzle(pool);

  return {
    async getDbNow(): Promise<Date> {
      const { rows } = await pool.query<{ db_now: Date }>('SELECT clock_timestamp() AS db_now');
      if (!rows[0]?.db_now) {
        throw new Error('Failed to read database timestamp');
      }
      return rows[0].db_now;
    },

    async createEvent(record: CreateEventRecord): Promise<EventRow> {
      try {
        const [created] = await db.insert(events).values(record).returning(eventSelectColumns);

        if (!created) {
          throw new Error('Event insert returned no row');
        }

        return mapEventRow(created);
      } catch (err) {
        if (isUniqueViolation(err)) {
          throw new AppError(409, 'EVENT_CODE_TAKEN', 'Event code is already in use');
        }
        throw err;
      }
    },

    async updateEvent(id: string, fields: UpdateEventRecord): Promise<EventRow | null> {
      try {
        const [updated] = await db
          .update(events)
          .set({
            ...fields,
            updatedAt: sql`clock_timestamp()`,
          })
          .where(eq(events.id, id))
          .returning(eventSelectColumns);

        return updated ? mapEventRow(updated) : null;
      } catch (err) {
        if (isUniqueViolation(err)) {
          throw new AppError(409, 'EVENT_CODE_TAKEN', 'Event code is already in use');
        }
        throw err;
      }
    },

    async addSeats(id: string, seatsToAdd: number): Promise<EventRow | null> {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const locked = await client.query<{ id: string }>(
          'SELECT id FROM events WHERE id = $1 FOR UPDATE',
          [id],
        );
        if (locked.rowCount === 0) {
          await client.query('ROLLBACK');
          return null;
        }

        const txDb = drizzle(client);
        const [updated] = await txDb
          .update(events)
          .set({
            seatsAvailable: sql`${events.seatsAvailable} + ${seatsToAdd}`,
            updatedAt: sql`clock_timestamp()`,
          })
          .where(
            and(
              eq(events.id, id),
              lte(sql`${events.seatsAvailable} + ${seatsToAdd}`, MAX_SEATS_AVAILABLE),
            ),
          )
          .returning(eventSelectColumns);

        if (!updated) {
          await client.query('ROLLBACK');
          throw new AppError(
            409,
            'SEAT_LIMIT_EXCEEDED',
            `Adding seats would exceed the limit of ${MAX_SEATS_AVAILABLE}`,
          );
        }

        await client.query('COMMIT');
        return mapEventRow(updated);
      } catch (err) {
        await client.query('ROLLBACK').catch(() => undefined);
        throw err;
      } finally {
        client.release();
      }
    },

    async deleteEvent(id: string): Promise<boolean> {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const locked = await client.query<{ id: string }>(
          'SELECT id FROM events WHERE id = $1 FOR UPDATE',
          [id],
        );
        if (locked.rowCount === 0) {
          await client.query('ROLLBACK');
          return false;
        }

        await client.query('DELETE FROM events WHERE id = $1', [id]);
        await client.query('COMMIT');
        return true;
      } catch (err) {
        await client.query('ROLLBACK').catch(() => undefined);
        throw err;
      } finally {
        client.release();
      }
    },

    async listUpcomingEvents({
      page,
      pageSize,
    }: PaginationQuery): Promise<{ rows: EventRow[]; total: number }> {
      const client = await pool.connect();
      try {
        await client.query('BEGIN READ ONLY');
        const txDb = drizzle(client);
        const upcomingFilter = gt(events.startsAt, sql`now()`);

        const [countRow] = await txDb.select({ total: count() }).from(events).where(upcomingFilter);

        const rows = await txDb
          .select({
            id: events.id,
            code: events.code,
            name: events.name,
            venue: events.venue,
            category: events.category,
            startsAt: events.startsAt,
            ticketPriceMinor: events.ticketPriceMinor,
            seatsAvailable: events.seatsAvailable,
            started: sql<boolean>`${events.startsAt} <= now()`,
          })
          .from(events)
          .where(upcomingFilter)
          .orderBy(asc(events.startsAt), asc(events.id))
          .limit(pageSize)
          .offset((page - 1) * pageSize);

        await client.query('COMMIT');
        return {
          rows: rows.map(mapEventRow),
          total: Number(countRow?.total ?? 0),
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

export type EventsRepository = ReturnType<typeof createEventsRepository>;
