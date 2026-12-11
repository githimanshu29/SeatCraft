import { eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import type { Pool } from 'pg';
import { isUniqueViolation } from '../../db/postgres-errors.js';
import { events } from '../../db/schema.js';
import { AppError } from '../../shared/errors.js';
import type { EventCategory } from './events.schema.js';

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
  };
}

export type EventsRepository = ReturnType<typeof createEventsRepository>;
