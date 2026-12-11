import fs from 'node:fs';
import path from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import type { Pool } from 'pg';

/** Resolves the Drizzle migrations directory across both src/ and compiled dist/ runs. */
export function resolveMigrationsFolder(baseDir: string = import.meta.dirname): string {
  const candidates = [
    path.resolve(baseDir, 'migrations'),
    path.resolve(baseDir, '..', '..', 'src', 'db', 'migrations'),
    path.resolve(process.cwd(), 'src', 'db', 'migrations'),
  ];

  const match = candidates.find((dir) => fs.existsSync(path.join(dir, 'meta', '_journal.json')));
  if (!match) {
    throw new Error(`Migrations directory not found. Checked: ${candidates.join(', ')}`);
  }

  return match;
}

/** Applies versioned Drizzle SQL migrations idempotently to the target PostgreSQL pool. */
export async function runMigrations(pool: Pool): Promise<void> {
  const db = drizzle(pool);
  await migrate(db, { migrationsFolder: resolveMigrationsFolder() });
}
