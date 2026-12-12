import { describe, expect, it } from 'vitest';
import {
  MAX_TICKET_PRICE_MINOR,
  toMajorPrice,
  toMinorUnits,
  totalMinorToMajor,
} from '../../src/shared/money.js';

describe('money conversion (E-04, T-06)', () => {
  it('converts valid 0..1,000,000 prices with up to 2 decimals to exact minor units', () => {
    expect(toMinorUnits(0)).toBe(0);
    expect(toMinorUnits(0.01)).toBe(1);
    expect(toMinorUnits(0.1)).toBe(10);
    expect(toMinorUnits(19.99)).toBe(1999);
    expect(toMinorUnits(250)).toBe(25000);
    expect(toMinorUnits(1_000_000)).toBe(MAX_TICKET_PRICE_MINOR);
  });

  it('converts minor units back to 2-decimal major numbers cleanly', () => {
    expect(toMajorPrice(0)).toBe(0);
    expect(toMajorPrice(1)).toBe(0.01);
    expect(toMajorPrice(1999)).toBe(19.99);
    expect(toMajorPrice(25000)).toBe(250);
    expect(toMajorPrice(MAX_TICKET_PRICE_MINOR)).toBe(1_000_000);
  });

  it.each([
    ['negative number', -1],
    ['negative fraction', -0.01],
    ['negative zero', -0],
    ['3 decimal places', 10.005],
    ['float addition artifact (0.1 + 0.2)', 0.1 + 0.2],
    ['above max price', 1_000_000.01],
    ['NaN', Number.NaN],
    ['Infinity', Number.POSITIVE_INFINITY],
    ['negative Infinity', Number.NEGATIVE_INFINITY],
    ['non-number string', '10' as unknown as number],
  ])('rejects invalid major price %s with RangeError in toMinorUnits', (_label, input) => {
    expect(() => toMinorUnits(input)).toThrow(RangeError);
  });

  it.each([-1, 1.5, MAX_TICKET_PRICE_MINOR + 1, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects invalid minor units %s with RangeError in toMajorPrice',
    (input) => {
      expect(() => toMajorPrice(input)).toThrow(RangeError);
    },
  );

  it('converts non-negative total minor units and rejects negative or unsafe totals', () => {
    expect(totalMinorToMajor(0)).toBe(0);
    expect(totalMinorToMajor(149997)).toBe(1499.97);
    expect(totalMinorToMajor(MAX_TICKET_PRICE_MINOR * 10)).toBe(10_000_000);

    expect(() => totalMinorToMajor(-1)).toThrow(RangeError);
    expect(() => totalMinorToMajor(1.5)).toThrow(RangeError);
    expect(() => totalMinorToMajor(Number.MAX_SAFE_INTEGER + 1)).toThrow(RangeError);
    expect(() => totalMinorToMajor(Number.NaN)).toThrow(RangeError);
  });
});
