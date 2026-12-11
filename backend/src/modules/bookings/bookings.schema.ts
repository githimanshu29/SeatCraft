import { z } from 'zod';

/** Request body validation schema for POST /api/events/:id/book. */
export const bookTicketsBodySchema = z.object({
  tickets: z
    .number({ error: 'tickets must be a whole number' })
    .int({ error: 'tickets must be a whole number' })
    .refine((value) => Number.isSafeInteger(value), {
      error: 'tickets must be a safe whole number',
    })
    .min(1, { error: 'tickets must be at least 1' }),
});

export const bookingIdParamSchema = z.object({
  id: z.string().uuid({ error: 'Invalid booking ID format' }),
});

export type BookTicketsBody = z.infer<typeof bookTicketsBodySchema>;
