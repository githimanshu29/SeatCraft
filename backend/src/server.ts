import http, { type Server } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Pool } from 'pg';
import { createApp } from './app.js';
import { type AppEnv, parseEnv } from './config/env.js';
import { closeDbPool, createDbPool } from './db/client.js';
import { createLogger, type AppLogger } from './shared/logger.js';

export interface ServerHandle {
  port: number;
  close: () => Promise<void>;
}

export interface StartServerDeps {
  env: AppEnv;
  pool?: Pool;
  logger?: AppLogger;
}

function closeHttpServer(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((err) => {
      if (err) {
        reject(err);
        return;
      }
      resolve();
    });
    server.closeIdleConnections?.();
  });
}

/** Starts the HTTP server and returns a handle whose close() drains HTTP then closes the pg pool. */
export async function startServer(deps: StartServerDeps): Promise<ServerHandle> {
  const logger =
    deps.logger ?? createLogger({ level: deps.env.NODE_ENV === 'test' ? 'silent' : 'info' });
  const ownsPool = !deps.pool;
  const pool =
    deps.pool ??
    createDbPool(deps.env.DATABASE_URL, deps.env.PG_POOL_MAX, (err) => {
      logger.error({ err }, 'Unexpected PostgreSQL pool error');
    });
  const app = createApp({ pool, env: deps.env, logger });

  let server: Server;
  try {
    server = await new Promise<Server>((resolve, reject) => {
      const srv = http.createServer(app);
      srv.once('error', reject);
      srv.once('listening', () => {
        srv.off('error', reject);
        resolve(srv);
      });
      srv.listen(deps.env.PORT);
    });
  } catch (err) {
    if (ownsPool) {
      await closeDbPool(pool);
    }
    throw err;
  }

  const addr = server.address();
  const port = typeof addr === 'object' && addr !== null ? addr.port : deps.env.PORT;

  let closingPromise: Promise<void> | null = null;
  const close = (): Promise<void> => {
    if (!closingPromise) {
      closingPromise = (async () => {
        await closeHttpServer(server);
        await closeDbPool(pool);
      })();
    }
    return closingPromise;
  };

  return { port, close };
}

function isMainModule(): boolean {
  const entry = process.argv[1];
  if (!entry) {
    return false;
  }
  return path.resolve(entry) === path.resolve(fileURLToPath(import.meta.url));
}

async function main(): Promise<void> {
  const env = parseEnv(process.env);
  const handle = await startServer({ env });
  console.log(`Seatcraft backend listening on port ${handle.port}`);

  const shutdown = (signal: NodeJS.Signals) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    void handle.close().then(
      () => process.exit(0),
      (err) => {
        console.error('Error during shutdown:', err);
        process.exit(1);
      },
    );
  };

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

if (isMainModule()) {
  main().catch((err) => {
    console.error('Fatal startup error:', err);
    process.exit(1);
  });
}
