import { describe, expect, it } from 'vitest';
import {
  bookingIdParamSchema,
  bookTicketsBodySchema,
} from '../../src/modules/bookings/bookings.schema.js';

describe('bookTicketsBodySchema — tickets validation matrix (B-01, BK-01)', () => {
  it('accepts valid positive safe-integer tickets', () => {
    expect(bookTicketsBodySchema.safeParse({ tickets: 1 })).toEqual({
      success: true,
      data: { tickets: 1 },
    });
    expect(bookTicketsBodySchema.safeParse({ tickets: 5 }).success).toBe(true);
  });

  it('validates bookingIdParamSchema UUID params', () => {
    expect(
      bookingIdParamSchema.safeParse({ id: '00000000-0000-4000-8000-000000000000' }).success,
    ).toBe(true);
    expect(bookingIdParamSchema.safeParse({ id: 'not-a-uuid' }).success).toBe(false);
  });

  it.each([
    ['missing field', {}],
    ['zero', { tickets: 0 }],
    ['negative', { tickets: -1 }],
    ['float', { tickets: 1.5 }],
    ['string', { tickets: '2' }],
    ['null', { tickets: null }],
    ['boolean', { tickets: true }],
    ['array', { tickets: [2] }],
    ['object', { tickets: {} }],
    ['Infinity (1e309)', { tickets: Infinity }],
    ['unsafe integer (2^53)', { tickets: Number.MAX_SAFE_INTEGER + 1 }],
  ])('rejects invalid tickets input: %s', (_label, payload) => {
    const parsed = bookTicketsBodySchema.safeParse(payload);
    expect(parsed.success).toBe(false);
  });
});
