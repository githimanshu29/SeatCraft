interface PgErrorShape {
  code?: unknown;
  constraint?: unknown;
  cause?: unknown;
}

/** Extracts the PostgreSQL SQLSTATE code from raw pg errors or Drizzle-wrapped errors. */
export function getPostgresErrorCode(err: unknown): string | undefined {
  if (!err || typeof err !== 'object') {
    return undefined;
  }
  const candidate = err as PgErrorShape;
  if (typeof candidate.code === 'string') {
    return candidate.code;
  }
  if (candidate.cause && typeof candidate.cause === 'object') {
    const nested = candidate.cause as PgErrorShape;
    if (typeof nested.code === 'string') {
      return nested.code;
    }
  }
  return undefined;
}

/** Returns true when a PostgreSQL error represents SQLSTATE 23505 (unique violation). */
export function isUniqueViolation(err: unknown): boolean {
  return getPostgresErrorCode(err) === '23505';
}
