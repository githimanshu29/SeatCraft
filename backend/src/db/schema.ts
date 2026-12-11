import { bigint, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  passwordHash: text('password_hash').notNull(),
  role: text('role').notNull().default('user'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const events = pgTable('events', {
  id: uuid('id').defaultRandom().primaryKey(),
  code: text('code').notNull(),
  name: text('name').notNull(),
  venue: text('venue').notNull(),
  category: text('category').notNull(),
  startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
  ticketPriceMinor: integer('ticket_price_minor').notNull(),
  seatsAvailable: integer('seats_available').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const bookings = pgTable('bookings', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull(),
  eventId: uuid('event_id').notNull(),
  tickets: integer('tickets').notNull(),
  unitPriceMinor: integer('unit_price_minor').notNull(),
  totalPriceMinor: bigint('total_price_minor', { mode: 'number' }).notNull(),
  status: text('status').notNull().default('confirmed'),
  bookedAt: timestamp('booked_at', { withTimezone: true }).notNull().defaultNow(),
  cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
});
