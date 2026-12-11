import type { Pool } from 'pg';

/** Compile-only stub for running SQL migrations against PostgreSQL (F-07a RED). */
export async function runMigrations(_pool: Pool): Promise<void> {
  // No-op stub until F-07a GREEN generates the initial Drizzle migration.
}
