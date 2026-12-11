import { and, asc, count, eq, gt, gte, lte, sql, type SQL } from 'drizzle-orm';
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

export interface SearchEventsFilter extends PaginationQuery {
  name?: string;
  venue?: string;
  category?: EventCategory;
  minPriceMinor?: number;
  maxPriceMinor?: number;
  dateFrom?: Date;
  dateTo?: Date;
}

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

async function runPaginatedEventQuery(
  pool: Pool,
  whereClause: SQL | undefined,
  { page, pageSize }: PaginationQuery,
): Promise<{ rows: EventRow[]; total: number }> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN READ ONLY');
    const txDb = drizzle(client);

    const [countRow] = await txDb.select({ total: count() }).from(events).where(whereClause);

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
      .where(whereClause)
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
}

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

        const hasBookings = await client.query<{ has_bookings: boolean }>(
          'SELECT EXISTS (SELECT 1 FROM bookings WHERE event_id = $1) AS has_bookings',
          [id],
        );
        if (hasBookings.rows[0]?.has_bookings) {
          await client.query('ROLLBACK');
          throw new AppError(409, 'EVENT_HAS_BOOKINGS', 'Cannot delete an event with bookings');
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

    async listUpcomingEvents(
      pagination: PaginationQuery,
    ): Promise<{ rows: EventRow[]; total: number }> {
      return runPaginatedEventQuery(pool, gt(events.startsAt, sql`now()`), pagination);
    },

    async searchEvents(filter: SearchEventsFilter): Promise<{ rows: EventRow[]; total: number }> {
      const conditions: SQL[] = [
        filter.dateFrom !== undefined
          ? gte(events.startsAt, filter.dateFrom)
          : gt(events.startsAt, sql`now()`),
      ];

      if (filter.name !== undefined) {
        const pattern = `%${escapeLikePattern(filter.name)}%`;
        conditions.push(sql`${events.name} ILIKE ${pattern} ESCAPE '\\'`);
      }
      if (filter.venue !== undefined) {
        const pattern = `%${escapeLikePattern(filter.venue)}%`;
        conditions.push(sql`${events.venue} ILIKE ${pattern} ESCAPE '\\'`);
      }
      if (filter.category !== undefined) {
        conditions.push(eq(events.category, filter.category));
      }
      if (filter.minPriceMinor !== undefined) {
        conditions.push(gte(events.ticketPriceMinor, filter.minPriceMinor));
      }
      if (filter.maxPriceMinor !== undefined) {
        conditions.push(lte(events.ticketPriceMinor, filter.maxPriceMinor));
      }
      if (filter.dateTo !== undefined) {
        conditions.push(lte(events.startsAt, filter.dateTo));
      }

      return runPaginatedEventQuery(pool, and(...conditions), {
        page: filter.page,
        pageSize: filter.pageSize,
      });
    },
  };
}

export type EventsRepository = ReturnType<typeof createEventsRepository>;
