import { sql } from 'drizzle-orm';
import { bigint, check, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    email: text('email').notNull().unique(),
    passwordHash: text('password_hash').notNull(),
    role: text('role').notNull().default('user'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check('users_name_len_check', sql`char_length(btrim(${table.name})) BETWEEN 1 AND 80`),
    check('users_email_lower_check', sql`${table.email} = lower(${table.email})`),
    check('users_role_check', sql`${table.role} IN ('user', 'admin')`),
  ],
);

export const events = pgTable(
  'events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: text('code').notNull().unique(),
    name: text('name').notNull(),
    venue: text('venue').notNull(),
    category: text('category').notNull(),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    ticketPriceMinor: integer('ticket_price_minor').notNull(),
    seatsAvailable: integer('seats_available').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('events_starts_at_idx').on(table.startsAt),
    check('events_code_format_check', sql`${table.code} ~ '^[A-Z0-9][A-Z0-9_-]{2,31}$'`),
    check('events_name_len_check', sql`char_length(btrim(${table.name})) BETWEEN 1 AND 120`),
    check('events_venue_len_check', sql`char_length(btrim(${table.venue})) BETWEEN 1 AND 120`),
    check(
      'events_category_check',
      sql`${table.category} IN ('concert', 'conference', 'sports', 'theatre')`,
    ),
    check('events_ticket_price_check', sql`${table.ticketPriceMinor} BETWEEN 0 AND 100000000`),
    check('events_seats_available_check', sql`${table.seatsAvailable} BETWEEN 0 AND 1000000`),
  ],
);

export const bookings = pgTable(
  'bookings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    eventId: uuid('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'restrict' }),
    tickets: integer('tickets').notNull(),
    unitPriceMinor: integer('unit_price_minor').notNull(),
    totalPriceMinor: bigint('total_price_minor', { mode: 'number' }).notNull(),
    status: text('status').notNull().default('confirmed'),
    bookedAt: timestamp('booked_at', { withTimezone: true }).notNull().defaultNow(),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
  },
  (table) => [
    index('bookings_user_booked_at_idx').on(table.userId, table.bookedAt.desc()),
    index('bookings_event_id_idx').on(table.eventId),
    check('bookings_tickets_positive_check', sql`${table.tickets} >= 1`),
    check('bookings_unit_price_non_neg_check', sql`${table.unitPriceMinor} >= 0`),
    check(
      'bookings_total_price_check',
      sql`${table.totalPriceMinor} = ${table.unitPriceMinor}::bigint * ${table.tickets}`,
    ),
    check('bookings_status_check', sql`${table.status} IN ('confirmed', 'cancelled')`),
    check(
      'bookings_cancelled_at_consistency_check',
      sql`(${table.status} = 'cancelled') = (${table.cancelledAt} IS NOT NULL)`,
    ),
  ],
);
