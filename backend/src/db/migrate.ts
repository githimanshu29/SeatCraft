import fs from 'node:fs';
import path from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import type { Pool } from 'pg';

/** Resolves the Drizzle migrations directory. */
export function resolveMigrationsFolder(baseDir: string = import.meta.dirname): string {
  const local = path.resolve(baseDir, 'migrations');
  if (fs.existsSync(local)) {
    return local;
  }
  return path.resolve(process.cwd(), 'src', 'db', 'migrations');
}

/** Applies versioned Drizzle SQL migrations idempotently to the target PostgreSQL pool. */
export async function runMigrations(pool: Pool): Promise<void> {
  const db = drizzle(pool);
  await migrate(db, { migrationsFolder: resolveMigrationsFolder() });
}
