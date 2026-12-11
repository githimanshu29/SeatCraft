import { z } from 'zod';
import { toMinorUnits } from '../../shared/money.js';
import { paginationQuerySchema } from '../../shared/pagination.js';

export const EVENT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre'] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export const MAX_SEATS_AVAILABLE = 1_000_000;
export const MAX_ADD_SEATS = 100_000;
export const MAX_SEARCH_TEXT_LENGTH = 100;

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

function cleanLabelSchema(fieldName: string, maxLength = 120) {
  return z
    .string({ error: `${fieldName} must be a string` })
    .refine((value) => !hasControlChars(value), {
      error: `${fieldName} must not contain control characters`,
    })
    .trim()
    .min(1, { error: `${fieldName} is required` })
    .max(maxLength, { error: `${fieldName} must be at most ${maxLength} characters` });
}

function optionalSearchTextSchema(fieldName: string) {
  return z
    .string({ error: `${fieldName} must be a string` })
    .refine((value) => !hasControlChars(value), {
      error: `${fieldName} must not contain control characters`,
    })
    .transform((value) => {
      const trimmed = value.trim();
      return trimmed.length === 0 ? undefined : trimmed;
    })
    .refine((value) => value === undefined || value.length <= MAX_SEARCH_TEXT_LENGTH, {
      error: `${fieldName} must be at most ${MAX_SEARCH_TEXT_LENGTH} characters`,
    })
    .optional();
}

const categorySchema = z.enum(EVENT_CATEGORIES, {
  error: `category must be one of: ${EVENT_CATEGORIES.join(', ')}`,
});

function isoDateTimeWithOffsetSchema(fieldName: string) {
  return z.iso
    .datetime({
      offset: true,
      error: `${fieldName} must be an ISO-8601 datetime with timezone offset`,
    })
    .refine((value) => !Number.isNaN(Date.parse(value)), {
      error: `${fieldName} must be a valid calendar datetime`,
    });
}

function finitePriceSchema(fieldName: string) {
  return z.number({ error: `${fieldName} must be a finite number` }).superRefine((val, ctx) => {
    try {
      toMinorUnits(val);
    } catch (err) {
      ctx.addIssue({
        code: 'custom',
        message: err instanceof Error ? err.message : `Invalid ${fieldName}`,
      });
    }
  });
}

function optionalQueryPriceSchema(fieldName: string) {
  return z.preprocess((value) => {
    if (value === undefined) {
      return undefined;
    }
    if (typeof value === 'string') {
      const trimmed = value.trim();
      return trimmed.length === 0 ? Number.NaN : Number(trimmed);
    }
    return value;
  }, finitePriceSchema(fieldName).optional());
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
  category: categorySchema,
  startsAt: isoDateTimeWithOffsetSchema('startsAt'),
  ticketPrice: finitePriceSchema('ticketPrice'),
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

export const searchEventsQuerySchema = z
  .object({
    name: optionalSearchTextSchema('name'),
    venue: optionalSearchTextSchema('venue'),
    category: categorySchema.optional(),
    minPrice: optionalQueryPriceSchema('minPrice'),
    maxPrice: optionalQueryPriceSchema('maxPrice'),
    dateFrom: isoDateTimeWithOffsetSchema('dateFrom').optional(),
    dateTo: isoDateTimeWithOffsetSchema('dateTo').optional(),
    ...paginationQuerySchema.shape,
  })
  .superRefine((data, ctx) => {
    if (
      data.minPrice !== undefined &&
      data.maxPrice !== undefined &&
      data.minPrice > data.maxPrice
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['minPrice'],
        message: 'minPrice must not exceed maxPrice',
      });
    }
    if (
      data.dateFrom !== undefined &&
      data.dateTo !== undefined &&
      Date.parse(data.dateFrom) > Date.parse(data.dateTo)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['dateFrom'],
        message: 'dateFrom must not be after dateTo',
      });
    }
  });

export type CreateEventBody = z.infer<typeof createEventBodySchema>;
export type UpdateEventBody = z.infer<typeof updateEventBodySchema>;
export type AddSeatsBody = z.infer<typeof addSeatsBodySchema>;
export type SearchEventsQuery = z.infer<typeof searchEventsQuerySchema>;
