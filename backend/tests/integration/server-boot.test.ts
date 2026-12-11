import type { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDbPool } from '../../src/db/client.js';
import { runMigrations } from '../../src/db/migrate.js';
import { startServer } from '../../src/server.js';
import { startPostgresContainer, type StartedTestPostgres } from '../helpers/pg-container.js';
import { createTestEnv } from '../helpers/test-env.js';

describe('HTTP server boot smoke & graceful shutdown', () => {
  let pg: StartedTestPostgres;

  beforeAll(async () => {
    pg = await startPostgresContainer();
    const initPool = createDbPool(pg.connectionUri, 2);
    await runMigrations(initPool);
    await initPool.end();
  }, 90_000);

  afterAll(async () => {
    await pg?.stop();
  });

  it('listens on a real port, serves GET /health over TCP, and closes server + pool gracefully', async () => {
    const pool: Pool = createDbPool(pg.connectionUri, 5);
    const env = createTestEnv(pg.connectionUri, { PORT: 0 });
    const handle = await startServer({ env, pool });

    expect(handle.port).toBeGreaterThan(0);

    const res = await fetch(`http://127.0.0.1:${handle.port}/health`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });

    await handle.close();
    expect(pool.ended).toBe(true);
    await expect(fetch(`http://127.0.0.1:${handle.port}/health`)).rejects.toThrow();
  });
});
