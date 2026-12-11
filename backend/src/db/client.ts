import type { Pool } from 'pg';

/** Compile-only stub for creating a bounded PostgreSQL pool (F-06 RED). */
export function createDbPool(_connectionString: string, _max = 10): Pool | null {
  return null;
}

/** Compile-only stub for verifying PostgreSQL connectivity via SELECT 1 (F-06 RED). */
export async function pingDatabase(_pool: Pool | null): Promise<number | null> {
  return null;
}

/** Closes a PostgreSQL pool if initialized. */
export async function closeDbPool(pool: Pool | null): Promise<void> {
  if (pool) {
    await pool.end();
  }
}
