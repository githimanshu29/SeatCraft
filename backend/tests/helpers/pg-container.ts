import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';

export interface StartedTestPostgres {
  container: StartedPostgreSqlContainer;
  connectionUri: string;
  stop: () => Promise<void>;
}

/** Boots an isolated real PostgreSQL 16 container via Testcontainers for integration tests. */
export async function startPostgresContainer(): Promise<StartedTestPostgres> {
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
