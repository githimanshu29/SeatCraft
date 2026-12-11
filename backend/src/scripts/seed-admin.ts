import type { Pool } from 'pg';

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

/** Compile-only stub for Slice A-16 RED. */
export async function seedAdmin(_deps: SeedAdminDeps): Promise<SeedAdminResult> {
  void _deps;
  return {
    id: '',
    name: '',
    email: '',
    role: 'admin',
  };
}
