import { describe, expect, it } from 'vitest';
import {
  createEventBodySchema,
  EVENT_CATEGORIES,
  updateEventBodySchema,
} from '../../src/modules/events/events.schema.js';

const validPayload = {
  code: '  sc-001 ',
  name: '  Jazz Night  ',
  venue: '  Blue Note Hall  ',
  category: 'concert',
  startsAt: '2027-06-15T18:30:00+05:30',
  ticketPrice: 1499.5,
  seatsAvailable: 250,
};

describe('createEventBodySchema (E-01, E-05)', () => {
  it('accepts valid payload, trims strings, and uppercases event code', () => {
    const parsed = createEventBodySchema.safeParse(validPayload);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.code).toBe('SC-001');
      expect(parsed.data.name).toBe('Jazz Night');
      expect(parsed.data.venue).toBe('Blue Note Hall');
    }
  });

  it.each([
    ['too short code', { ...validPayload, code: 'AB' }],
    ['code > 32 chars', { ...validPayload, code: `A${'B'.repeat(32)}` }],
    ['leading dash', { ...validPayload, code: '-ABC' }],
    ['space in code', { ...validPayload, code: 'SC 001' }],
    ['cyrillic lookalike in code', { ...validPayload, code: 'S\u0421-001' }],
    ['blank name', { ...validPayload, name: '   ' }],
    ['control char in name', { ...validPayload, name: 'Jazz\u0007Night' }],
    ['name > 120 chars', { ...validPayload, name: 'x'.repeat(121) }],
    ['blank venue', { ...validPayload, venue: '   ' }],
    ['control char in venue', { ...validPayload, venue: 'Hall\n1' }],
    ['venue > 120 chars', { ...validPayload, venue: 'v'.repeat(121) }],
    ['unknown category', { ...validPayload, category: 'workshop' }],
    ['category wrong case', { ...validPayload, category: 'Concert' }],
    ['startsAt missing offset', { ...validPayload, startsAt: '2027-06-15T18:30:00' }],
    ['startsAt invalid calendar', { ...validPayload, startsAt: '2026-13-40T10:00:00Z' }],
    ['3dp price', { ...validPayload, ticketPrice: 10.005 }],
    ['float artifact price', { ...validPayload, ticketPrice: 0.1 + 0.2 }],
    ['negative price', { ...validPayload, ticketPrice: -1 }],
    ['string price', { ...validPayload, ticketPrice: '10' }],
    ['price above max', { ...validPayload, ticketPrice: 1_000_000.01 }],
    ['negative seats', { ...validPayload, seatsAvailable: -1 }],
    ['decimal seats', { ...validPayload, seatsAvailable: 1.5 }],
    ['string seats', { ...validPayload, seatsAvailable: '5' }],
    ['seats above max', { ...validPayload, seatsAvailable: 1_000_001 }],
  ])('rejects %s', (_label, payload) => {
    const parsed = createEventBodySchema.safeParse(payload);
    expect(parsed.success).toBe(false);
  });

  it('lists allowed categories in category validation message', () => {
    const parsed = createEventBodySchema.safeParse({ ...validPayload, category: 'festival' });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const msg = parsed.error.issues.map((i) => i.message).join(' ');
      for (const category of EVENT_CATEGORIES) {
        expect(msg).toContain(category);
      }
    }
  });

  it('accepts partial updates in updateEventBodySchema and rejects empty objects', () => {
    expect(updateEventBodySchema.safeParse({ name: '  Updated Show  ' })).toEqual({
      success: true,
      data: { name: 'Updated Show' },
    });
    expect(updateEventBodySchema.safeParse({}).success).toBe(false);
  });
});
