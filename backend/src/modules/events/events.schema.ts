import { z } from 'zod';
import { toMinorUnits } from '../../shared/money.js';

export const EVENT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre'] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export const MAX_SEATS_AVAILABLE = 1_000_000;
export const MAX_ADD_SEATS = 100_000;

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

function cleanLabelSchema(fieldName: string) {
  return z
    .string({ error: `${fieldName} must be a string` })
    .refine((value) => !hasControlChars(value), {
      error: `${fieldName} must not contain control characters`,
    })
    .trim()
    .min(1, { error: `${fieldName} is required` })
    .max(120, { error: `${fieldName} must be at most 120 characters` });
}

export const eventCodeSchema = z
  .string({ error: 'Event code must be a string' })
  .trim()
  .transform((value) => value.toUpperCase())
  .pipe(
    z.string().regex(/^[A-Z0-9][A-Z0-9_-]{2,31}$/, {
      error:
        'Event code must be 3-32 characters starting with A-Z or 0-9 (only A-Z, 0-9, _ and - allowed)',
    }),
  );

const updatableEventFieldsSchema = z.object({
  code: eventCodeSchema,
  name: cleanLabelSchema('name'),
  venue: cleanLabelSchema('venue'),
  category: z.enum(EVENT_CATEGORIES, {
    error: `category must be one of: ${EVENT_CATEGORIES.join(', ')}`,
  }),
  startsAt: z.iso
    .datetime({
      offset: true,
      error: 'startsAt must be an ISO-8601 datetime with timezone offset',
    })
    .refine((value) => !Number.isNaN(Date.parse(value)), {
      error: 'startsAt must be a valid calendar datetime',
    }),
  ticketPrice: z
    .number({ error: 'ticketPrice must be a finite number' })
    .superRefine((val, ctx) => {
      try {
        toMinorUnits(val);
      } catch (err) {
        ctx.addIssue({
          code: 'custom',
          message: err instanceof Error ? err.message : 'Invalid ticket price',
        });
      }
    }),
});

export const createEventBodySchema = updatableEventFieldsSchema.extend({
  seatsAvailable: z
    .number({ error: 'seatsAvailable must be a whole number' })
    .int({ error: 'seatsAvailable must be a whole number' })
    .min(0, { error: 'seatsAvailable must be at least 0' })
    .max(MAX_SEATS_AVAILABLE, {
      error: `seatsAvailable must be at most ${MAX_SEATS_AVAILABLE}`,
    }),
});

export const updateEventBodySchema = updatableEventFieldsSchema
  .partial()
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    error: 'At least one updatable field is required',
  });

export const addSeatsBodySchema = z.object({
  seats: z
    .number({ error: 'seats must be a whole number' })
    .int({ error: 'seats must be a whole number' })
    .min(1, { error: 'seats must be at least 1' })
    .max(MAX_ADD_SEATS, { error: `seats must be at most ${MAX_ADD_SEATS}` }),
});

export const eventIdParamSchema = z.object({
  id: z.string().uuid({ error: 'Invalid event ID format' }),
});

export interface SearchEventsQuery {
  name?: string;
  venue?: string;
  category?: EventCategory;
  minPrice?: number;
  maxPrice?: number;
  dateFrom?: string;
  dateTo?: string;
  page: number;
  pageSize: number;
}

/** Compile-only stub for M4 Slice 1 RED. */
export const searchEventsQuerySchema = z.unknown() as unknown as z.ZodType<SearchEventsQuery>;

export type CreateEventBody = z.infer<typeof createEventBodySchema>;
export type UpdateEventBody = z.infer<typeof updateEventBodySchema>;
export type AddSeatsBody = z.infer<typeof addSeatsBodySchema>;
