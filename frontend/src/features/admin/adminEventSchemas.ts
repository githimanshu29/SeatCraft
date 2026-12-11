import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { z } from 'zod';
import { mapApiError } from '../../lib/apiErrors';
import type { EventCategory, EventDto } from '../../lib/types';
import type { CreateEventPayload, UpdateEventPayload } from '../events/eventsApi';

export const ADMIN_CATEGORIES: readonly EventCategory[] = [
  'concert',
  'conference',
  'sports',
  'theatre',
];

const pad2 = (n: number) => String(n).padStart(2, '0');

/** Converts UTC ISO timestamp into local YYYY-MM-DDTHH:mm string for datetime-local inputs. */
export function isoToDatetimeLocal(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/** Converts datetime-local value into a UTC ISO-8601 string with offset. */
export function datetimeLocalToIso(localValue: string): string {
  return new Date(localValue).toISOString();
}

export const baseEventFormSchema = z.object({
  code: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .pipe(
      z
        .string()
        .regex(
          /^[A-Z0-9][A-Z0-9_-]{2,31}$/,
          'Use 3-32 characters starting with A-Z or 0-9 (only A-Z, 0-9, _ and -).',
        ),
    ),
  name: z.string().trim().min(1, 'Event name is required.').max(120, 'At most 120 characters.'),
  venue: z.string().trim().min(1, 'Venue is required.').max(120, 'At most 120 characters.'),
  category: z.enum(['concert', 'conference', 'sports', 'theatre'], {
    error: 'Choose a category.',
  }),
  startsAt: z
    .string()
    .min(1, 'Date and time is required.')
    .refine((v) => !Number.isNaN(new Date(v).getTime()), 'Enter a valid date and time.'),
  ticketPrice: z
    .string()
    .trim()
    .regex(/^\d+(?:\.\d{1,2})?$/, 'Enter a non-negative price with up to 2 decimal places.')
    .refine((v) => Number(v) <= 1_000_000, 'Price cannot exceed 1,000,000.'),
});

export const createEventFormSchema = baseEventFormSchema.extend({
  seatsAvailable: z
    .string()
    .trim()
    .regex(/^\d+$/, 'Enter a whole number of seats.')
    .refine((v) => Number(v) >= 0 && Number(v) <= 1_000_000, 'Seats must be 0 to 1,000,000.'),
});

export type BaseEventFormValues = z.infer<typeof baseEventFormSchema>;
export type CreateEventFormValues = z.infer<typeof createEventFormSchema>;

export function toCreatePayload(values: CreateEventFormValues): CreateEventPayload {
  return {
    code: values.code.trim().toUpperCase(),
    name: values.name.trim(),
    venue: values.venue.trim(),
    category: values.category,
    startsAt: datetimeLocalToIso(values.startsAt),
    ticketPrice: Number(values.ticketPrice.trim()),
    seatsAvailable: Number(values.seatsAvailable.trim()),
  };
}

/** Computes a minimal PUT diff payload containing only fields modified from the list row. */
export function buildEventPatchPayload(
  original: EventDto,
  edited: BaseEventFormValues,
): UpdateEventPayload {
  const patch: UpdateEventPayload = {};
  const nextCode = edited.code.trim().toUpperCase();
  if (nextCode !== original.code) patch.code = nextCode;
  if (edited.name.trim() !== original.name) patch.name = edited.name.trim();
  if (edited.venue.trim() !== original.venue) patch.venue = edited.venue.trim();
  if (edited.category !== original.category) patch.category = edited.category;
  if (edited.startsAt !== isoToDatetimeLocal(original.startsAt)) {
    patch.startsAt = datetimeLocalToIso(edited.startsAt);
  }
  const nextPrice = Number(edited.ticketPrice.trim());
  if (nextPrice !== original.ticketPrice) patch.ticketPrice = nextPrice;
  return patch;
}

/** Maps backend details[] and EVENT_CODE_TAKEN onto form fields or banner. */
export function applyEventServerError<T extends FieldValues>(
  err: unknown,
  allowedFields: readonly Path<T>[],
  setError: UseFormSetError<T>,
  setBanner: (banner: { message: string; requestId: string | null } | null) => void,
) {
  const mapped = mapApiError(err);
  if (mapped.code === 'EVENT_CODE_TAKEN' && allowedFields.includes('code' as Path<T>)) {
    setError('code' as Path<T>, { message: mapped.message });
    return;
  }
  let assigned = false;
  for (const [field, message] of Object.entries(mapped.fieldErrors)) {
    if (allowedFields.includes(field as Path<T>)) {
      setError(field as Path<T>, { message });
      assigned = true;
    }
  }
  if (!assigned) {
    setBanner({ message: mapped.message, requestId: mapped.requestId });
  }
}
