import { z } from 'zod';

export const postgresUrlSchema = z.string().refine(
  (value) => {
    try {
      const parsed = new URL(value);
      return (
        (parsed.protocol === 'postgres:' || parsed.protocol === 'postgresql:') &&
        parsed.hostname.length > 0
      );
    } catch {
      return false;
    }
  },
  { error: 'Must be a valid postgres:// or postgresql:// URL' },
);

function isValidHttpOrigin(entry: string): boolean {
  if (entry === '*') {
    return false;
  }
  try {
    const parsed = new URL(entry);
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      parsed.origin === entry &&
      parsed.pathname === '/' &&
      parsed.search === '' &&
      parsed.hash === ''
    );
  } catch {
    return false;
  }
}

const envSchema = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    DATABASE_URL: postgresUrlSchema,
    PG_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
    JWT_SECRET: z.string().refine((value) => Buffer.byteLength(value, 'utf8') >= 32, {
      error: 'JWT_SECRET must be at least 32 bytes',
    }),
    JWT_EXPIRES_IN: z.string().trim().min(1).default('1h'),
    CORS_ORIGINS: z
      .string()
      .optional()
      .default('')
      .transform((value) =>
        value
          .split(',')
          .map((origin) => origin.trim())
          .filter((origin) => origin.length > 0),
      )
      .refine((origins) => origins.every(isValidHttpOrigin), {
        error:
          'CORS_ORIGINS must be comma-separated http:// or https:// origins without paths or wildcards',
      }),
    AUTH_RATE_LIMIT_MAX: z.coerce.number().int().min(0).max(1000).default(10),
    BOOKING_RATE_LIMIT_MAX: z.coerce.number().int().min(0).max(10_000).default(30),
    TRUST_PROXY: z.preprocess((value) => {
      if (value === undefined) return 0;
      if (typeof value === 'string') {
        const trimmed = value.trim();
        return trimmed.length === 0 ? Number.NaN : Number(trimmed);
      }
      return value;
    }, z.number().int().min(0).max(10)),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production' && data.AUTH_RATE_LIMIT_MAX === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['AUTH_RATE_LIMIT_MAX'],
        message: 'AUTH_RATE_LIMIT_MAX must be at least 1 in production',
      });
    }
    if (data.NODE_ENV === 'production' && data.BOOKING_RATE_LIMIT_MAX === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['BOOKING_RATE_LIMIT_MAX'],
        message: 'BOOKING_RATE_LIMIT_MAX must be at least 1 in production',
      });
    }
  });

export type AppEnv = z.infer<typeof envSchema>;

/** Validates and parses runtime environment variables at startup; throws on invalid config. */
export function parseEnv(raw: NodeJS.ProcessEnv): AppEnv {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return result.data;
}
