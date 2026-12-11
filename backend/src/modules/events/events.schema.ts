import { z } from 'zod';

export const EVENT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre'] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export interface CreateEventBody {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPrice: number;
  seatsAvailable: number;
}

/** Compile-only stub for Slice E-01 / E-05 RED. */
export const createEventBodySchema = z.unknown() as unknown as z.ZodType<CreateEventBody>;
