import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';

function needsPostgresForInvocation(argv: string[]): boolean {
  const pathTokens = argv
    .slice(2)
    .filter((arg) => !arg.startsWith('-') && (arg.includes('tests') || arg.endsWith('.ts')));

  if (pathTokens.length === 0) {
    return true;
  }

  return pathTokens.some((token) => {
    const normalized = token.replaceAll('\\', '/');
    return !normalized.startsWith('tests/unit') && !normalized.startsWith('tests/http');
  });
}

/** Starts one shared PostgreSQL 16 Testcontainer per Vitest run for DB-backed suites. */
export default async function setup(): Promise<(() => Promise<void>) | undefined> {
  if (!needsPostgresForInvocation(process.argv)) {
    return undefined;
  }

  const container: StartedPostgreSqlContainer = await new PostgreSqlContainer('postgres:16-alpine')
    .withDatabase('postgres')
    .withUsername('seatcraft')
    .withPassword('seatcraft')
    .withCommand(['postgres', '-c', 'max_connections=200'])
    .start();

  process.env.TEST_PG_ADMIN_URI = container.getConnectionUri();

  return async () => {
    delete process.env.TEST_PG_ADMIN_URI;
    await container.stop();
  };
}
