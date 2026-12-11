import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/node-postgres';
import type { Pool } from 'pg';
import { z } from 'zod';
import { postgresUrlSchema } from '../config/env.js';
import { closeDbPool, createDbPool } from '../db/client.js';
import { users } from '../db/schema.js';
import { registerBodySchema } from '../modules/auth/auth.schema.js';
import { hashPassword } from '../modules/auth/password.js';

export interface SeedAdminResult {
  id: string;
  name: string;
  email: string;
  role: 'admin';
}

export interface SeedAdminDeps {
  pool: Pool;
  env: NodeJS.ProcessEnv;
}

const seedDbEnvSchema = z.object({
  DATABASE_URL: postgresUrlSchema,
  PG_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
});

function parseSeedCredentials(rawEnv: NodeJS.ProcessEnv) {
  const parsed = registerBodySchema.safeParse({
    name: rawEnv.ADMIN_NAME,
    email: rawEnv.ADMIN_EMAIL,
    password: rawEnv.ADMIN_PASSWORD,
  });

  if (!parsed.success) {
    const fieldMap: Record<string, string> = {
      name: 'ADMIN_NAME',
      email: 'ADMIN_EMAIL',
      password: 'ADMIN_PASSWORD',
    };
    const details = parsed.error.issues
      .map((issue) => `${fieldMap[String(issue.path[0] ?? '')] ?? 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid admin seed configuration: ${details}`);
  }

  return parsed.data;
}

/** Creates or idempotently updates the configured admin user from ADMIN_* env variables. */
export async function seedAdmin(deps: SeedAdminDeps): Promise<SeedAdminResult> {
  const { name, email, password } = parseSeedCredentials(deps.env);
  const passwordHash = await hashPassword(password);
  const db = drizzle(deps.pool);

  const [admin] = await db
    .insert(users)
    .values({
      name,
      email,
      passwordHash,
      role: 'admin',
    })
    .onConflictDoUpdate({
      target: users.email,
      set: {
        name,
        passwordHash,
        role: 'admin',
      },
    })
    .returning({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
    });

  if (!admin) {
    throw new Error('Admin seed upsert returned no row');
  }

  return {
    id: admin.id,
    name: admin.name,
    email: admin.email,
    role: 'admin',
  };
}

function isMainModule(): boolean {
  const entry = process.argv[1];
  if (!entry) {
    return false;
  }
  return path.resolve(entry) === path.resolve(fileURLToPath(import.meta.url));
}

async function main(): Promise<void> {
  const dbEnv = seedDbEnvSchema.parse(process.env);
  const pool = createDbPool(dbEnv.DATABASE_URL, dbEnv.PG_POOL_MAX);
  try {
    const admin = await seedAdmin({ pool, env: process.env });
    console.log(`Seeded admin account: ${admin.email} (${admin.id})`);
  } finally {
    await closeDbPool(pool);
  }
}

if (isMainModule()) {
  main().catch((err) => {
    console.error('Admin seed failed:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
