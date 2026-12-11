import { Pool } from 'pg';

/** Creates a bounded PostgreSQL connection pool. */
export function createDbPool(
  connectionString: string,
  max = 10,
  _onError?: (err: Error) => void,
): Pool {
  void _onError;
  return new Pool({
    connectionString,
    max,
  });
}

/** Verifies PostgreSQL connectivity by executing SELECT 1. */
export async function pingDatabase(pool: Pool | null): Promise<number | null> {
  if (!pool) {
    return null;
  }

  const result = await pool.query<{ ok: number }>('SELECT 1 AS ok');
  return result.rows[0]?.ok ?? null;
}

/** Closes a PostgreSQL pool if initialized. */
export async function closeDbPool(pool: Pool | null): Promise<void> {
  if (pool) {
    await pool.end();
  }
}
