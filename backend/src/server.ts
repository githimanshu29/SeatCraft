import type { Pool } from 'pg';
import type { AppEnv } from './config/env.js';

export interface ServerHandle {
  port: number;
  close: () => Promise<void>;
}

export interface StartServerDeps {
  env: AppEnv;
  pool?: Pool;
}

/** Compile-only stub for HTTP server startup and graceful shutdown (Gap Slice 1 RED). */
export async function startServer(_deps: StartServerDeps): Promise<ServerHandle> {
  return {
    port: 0,
    close: async () => {},
  };
}
