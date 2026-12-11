export interface AppEnv {
  PORT: number;
  NODE_ENV: 'development' | 'test' | 'production';
  DATABASE_URL: string;
  PG_POOL_MAX: number;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  CORS_ORIGINS: string[];
  AUTH_RATE_LIMIT_MAX: number;
}

/** Compile-only stub for environment parsing before F-05 GREEN Zod validation. */
export function parseEnv(raw: NodeJS.ProcessEnv): AppEnv {
  return {
    PORT: Number(raw.PORT ?? 4000),
    NODE_ENV: 'test',
    DATABASE_URL: raw.DATABASE_URL ?? '',
    PG_POOL_MAX: Number(raw.PG_POOL_MAX ?? 10),
    JWT_SECRET: raw.JWT_SECRET ?? '',
    JWT_EXPIRES_IN: raw.JWT_EXPIRES_IN ?? '1h',
    CORS_ORIGINS: (raw.CORS_ORIGINS ?? '').split(',').filter(Boolean),
    AUTH_RATE_LIMIT_MAX: Number(raw.AUTH_RATE_LIMIT_MAX ?? 10),
  };
}
