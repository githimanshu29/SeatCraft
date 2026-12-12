import type { AppEnv } from '../../src/config/env.js';

/** Builds deterministic test environment configuration for integration suites. */
export function createTestEnv(databaseUrl: string, overrides?: Partial<AppEnv>): AppEnv {
  return {
    PORT: 0,
    NODE_ENV: 'test',
    DATABASE_URL: databaseUrl,
    PG_POOL_MAX: 10,
    JWT_SECRET: 'test-only-jwt-secret-must-be-at-least-32-bytes-long',
    JWT_EXPIRES_IN: '1h',
    CORS_ORIGINS: ['http://localhost:5173'],
    AUTH_RATE_LIMIT_MAX: 0,
    BOOKING_RATE_LIMIT_MAX: 0,
    TRUST_PROXY: 0,
    ...overrides,
  };
}
