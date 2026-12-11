import { randomUUID } from 'node:crypto';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { Client } from 'pg';

export interface StartedTestPostgres {
  container?: StartedPostgreSqlContainer;
  connectionUri: string;
  stop: () => Promise<void>;
}

function withDatabaseName(uri: string, dbName: string): string {
  const parsed = new URL(uri);
  parsed.pathname = `/${dbName}`;
  return parsed.toString();
}

/**
 * Provides an isolated fresh PostgreSQL database per caller.
 * Uses the shared per-run Testcontainer when TEST_PG_ADMIN_URI is set (creating/dropping a dedicated DB),
 * or falls back to an isolated standalone container when invoked directly without globalSetup.
 */
export async function startPostgresContainer(): Promise<StartedTestPostgres> {
  const adminUri = process.env.TEST_PG_ADMIN_URI;
  if (adminUri) {
    const dbName = `seatcraft_${randomUUID().replaceAll('-', '_')}`;
    const adminClient = new Client({ connectionString: adminUri });
    await adminClient.connect();
    try {
      await adminClient.query(`CREATE DATABASE "${dbName}"`);
    } finally {
      await adminClient.end();
    }

    return {
      connectionUri: withDatabaseName(adminUri, dbName),
      stop: async () => {
        const cleanupClient = new Client({ connectionString: adminUri });
        await cleanupClient.connect();
        try {
          await cleanupClient.query(`DROP DATABASE IF EXISTS "${dbName}" WITH (FORCE)`);
        } finally {
          await cleanupClient.end();
        }
      },
    };
  }

  const container = await new PostgreSqlContainer('postgres:16-alpine')
    .withDatabase('seatcraft_test')
    .withUsername('seatcraft')
    .withPassword('seatcraft')
    .start();

  return {
    container,
    connectionUri: container.getConnectionUri(),
    stop: async () => {
      await container.stop();
    },
  };
}
