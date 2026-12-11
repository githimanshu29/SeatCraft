export const MAX_TICKET_PRICE_MINOR = 100_000_000;

/**
 * Converts a finite major price with at most 2 decimal places into integer minor units
 * using exact decimal parsing rather than floating-point multiplication.
 */
export function toMinorUnits(major: number): number {
  if (typeof major !== 'number' || !Number.isFinite(major) || Object.is(major, -0) || major < 0) {
    throw new RangeError('Ticket price must be a non-negative finite number');
  }

  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(major));
  if (!match?.[1]) {
    throw new RangeError('Ticket price must have at most 2 decimal places');
  }

  const whole = Number(match[1]);
  const fraction = Number((match[2] ?? '').padEnd(2, '0'));
  const minor = whole * 100 + fraction;

  if (!Number.isSafeInteger(minor) || minor > MAX_TICKET_PRICE_MINOR) {
    throw new RangeError('Ticket price exceeds maximum supported value');
  }

  return minor;
}

/** Converts integer minor units in [0, 100_000_000] to a 2-decimal major JSON number. */
export function toMajorPrice(minor: number): number {
  if (!Number.isSafeInteger(minor) || minor < 0 || minor > MAX_TICKET_PRICE_MINOR) {
    throw new RangeError('Minor price units must be an integer between 0 and 100000000');
  }

  return Number((minor / 100).toFixed(2));
}

/** Converts non-negative safe-integer total minor units to a 2-decimal major JSON number. */
export function totalMinorToMajor(minor: number): number {
  if (!Number.isSafeInteger(minor) || minor < 0) {
    throw new RangeError('Total minor price units must be a non-negative safe integer');
  }

  return Number((minor / 100).toFixed(2));
}
