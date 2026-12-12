import { describe, expect, it } from 'vitest';
import { searchEventsQuerySchema } from '../../src/modules/events/events.schema.js';

describe('searchEventsQuerySchema (S-04, S-05, S-06, S-10)', () => {
  it('normalizes optional text filters, treats whitespace-only as undefined, and sets pagination defaults', () => {
    const parsed = searchEventsQuerySchema.safeParse({
      name: '  Jazz  ',
      venue: '   ',
      category: 'concert',
      minPrice: '100.50',
      maxPrice: '100.50',
      dateFrom: '2027-06-15T06:30:00Z',
      dateTo: '2027-06-15T12:00:00+05:30',
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual({
        name: 'Jazz',
        venue: undefined,
        category: 'concert',
        minPrice: 100.5,
        maxPrice: 100.5,
        dateFrom: '2027-06-15T06:30:00Z',
        dateTo: '2027-06-15T12:00:00+05:30',
        page: 1,
        pageSize: 12,
      });
    }

    expect(searchEventsQuerySchema.safeParse({ name: 'a'.repeat(100) }).success).toBe(true);
  });

  it.each([
    ['name > 100 chars', { name: 'a'.repeat(101) }],
    ['control char 0x1f in name', { name: 'Jazz\u001fFest' }],
    ['venue > 100 chars', { venue: 'v'.repeat(101) }],
    ['unknown category', { category: 'workshop' }],
    ['capitalized category', { category: 'Concert' }],
    ['category with trailing space', { category: 'concert ' }],
    ['negative minPrice', { minPrice: '-1' }],
    ['3dp maxPrice', { maxPrice: '10.005' }],
    ['non-numeric minPrice', { minPrice: 'abc' }],
    ['blank minPrice', { minPrice: '   ' }],
    ['minPrice > maxPrice', { minPrice: '500', maxPrice: '499.99' }],
    ['dateFrom missing offset', { dateFrom: '2027-06-15T10:00:00' }],
    ['malformed dateTo', { dateTo: '2026-13-40T00:00:00Z' }],
    [
      'dateFrom > dateTo across timezones',
      { dateFrom: '2027-06-15T13:00:00+05:30', dateTo: '2027-06-15T07:00:00Z' },
    ],
    ['pageSize = 0', { pageSize: '0' }],
    ['pageSize = 51', { pageSize: '51' }],
  ])('rejects invalid query filter: %s', (_label, query) => {
    const parsed = searchEventsQuerySchema.safeParse(query);
    expect(parsed.success).toBe(false);
  });
});
