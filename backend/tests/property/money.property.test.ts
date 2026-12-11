import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { MAX_TICKET_PRICE_MINOR, toMajorPrice, toMinorUnits } from '../../src/shared/money.js';

describe('money round-trip property (E-04, T-06)', () => {
  it('round-trips every integer minor value in 0..100,000,000 through major price cleanly', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: MAX_TICKET_PRICE_MINOR }), (minor) => {
        const major = toMajorPrice(minor);
        expect(Number.isFinite(major)).toBe(true);
        expect(major).toBeGreaterThanOrEqual(0);
        expect(major).toBeLessThanOrEqual(1_000_000);
        expect(toMinorUnits(major)).toBe(minor);
      }),
      { seed: 20261211, numRuns: 500 },
    );
  });
});
