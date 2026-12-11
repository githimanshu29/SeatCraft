import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeDbPool, createDbPool, pingDatabase } from '../../src/db/client.js';
import { startPostgresContainer, type StartedTestPostgres } from '../helpers/pg-container.js';

describe('Database connectivity (real PostgreSQL via Testcontainers)', () => {
  let pg: StartedTestPostgres;

  beforeAll(async () => {
    pg = await startPostgresContainer();
  }, 90_000);

  afterAll(async () => {
    await pg?.stop();
  });

  it('connects to PostgreSQL and executes SELECT 1', async () => {
    const pool = createDbPool(pg.connectionUri, 5);
    try {
      const result = await pingDatabase(pool);
      expect(result).toBe(1);
    } finally {
      await closeDbPool(pool);
    }
  });
});
