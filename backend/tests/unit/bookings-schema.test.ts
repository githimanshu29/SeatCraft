import { describe, expect, it } from 'vitest';
import { bookTicketsBodySchema } from '../../src/modules/bookings/bookings.schema.js';

describe('bookTicketsBodySchema — tickets validation matrix (B-01, BK-01)', () => {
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
