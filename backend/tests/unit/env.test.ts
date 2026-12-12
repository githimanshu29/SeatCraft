import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';

const validBaseEnv: NodeJS.ProcessEnv = {
  NODE_ENV: 'test',
  PORT: '4000',
  DATABASE_URL: 'postgresql://seatcraft:seatcraft@localhost:5432/seatcraft',
  PG_POOL_MAX: '10',
  JWT_SECRET: 'a'.repeat(32),
  JWT_EXPIRES_IN: '1h',
  CORS_ORIGINS: 'http://localhost:5173,http://127.0.0.1:5173',
  AUTH_RATE_LIMIT_MAX: '10',
};

describe('parseEnv', () => {
  it('parses valid environment configuration and splits CORS_ORIGINS', () => {
    const env = parseEnv(validBaseEnv);

    expect(env.PORT).toBe(4000);
    expect(env.PG_POOL_MAX).toBe(10);
    expect(env.CORS_ORIGINS).toEqual(['http://localhost:5173', 'http://127.0.0.1:5173']);
    expect(env.JWT_SECRET).toBe('a'.repeat(32));
  });

  it('throws when JWT_SECRET is missing or shorter than 32 bytes', () => {
    expect(() => parseEnv({ ...validBaseEnv, JWT_SECRET: undefined })).toThrow();
    expect(() => parseEnv({ ...validBaseEnv, JWT_SECRET: 'a'.repeat(31) })).toThrow();
  });

  it('throws when DATABASE_URL is missing or invalid', () => {
    expect(() => parseEnv({ ...validBaseEnv, DATABASE_URL: '' })).toThrow();
    expect(() => parseEnv({ ...validBaseEnv, DATABASE_URL: 'not-a-postgres-url' })).toThrow();
  });

  it('throws when PG_POOL_MAX or PORT is out of valid bounds', () => {
    expect(() => parseEnv({ ...validBaseEnv, PG_POOL_MAX: '0' })).toThrow();
    expect(() => parseEnv({ ...validBaseEnv, PORT: '-1' })).toThrow();
  });

  it.each(['*', 'not-a-url', 'ftp://localhost:5173', 'http://localhost:5173/path'])(
    'throws when CORS_ORIGINS contains invalid origin %s',
    (badOrigin) => {
      expect(() => parseEnv({ ...validBaseEnv, CORS_ORIGINS: badOrigin })).toThrow();
    },
  );

  it('validates AUTH_RATE_LIMIT_MAX defaults, bounds, test override, and forbids 0 in production', () => {
    const defaulted = parseEnv({ ...validBaseEnv, AUTH_RATE_LIMIT_MAX: undefined });
    expect(defaulted.AUTH_RATE_LIMIT_MAX).toBe(10);

    const validProd = parseEnv({
      ...validBaseEnv,
      NODE_ENV: 'production',
      AUTH_RATE_LIMIT_MAX: '1000',
    });
    expect(validProd.AUTH_RATE_LIMIT_MAX).toBe(1000);

    const testOverride = parseEnv({
      ...validBaseEnv,
      NODE_ENV: 'test',
      AUTH_RATE_LIMIT_MAX: '0',
    });
    expect(testOverride.AUTH_RATE_LIMIT_MAX).toBe(0);

    expect(() =>
      parseEnv({ ...validBaseEnv, NODE_ENV: 'production', AUTH_RATE_LIMIT_MAX: '0' }),
    ).toThrow(/AUTH_RATE_LIMIT_MAX/i);
    expect(() => parseEnv({ ...validBaseEnv, AUTH_RATE_LIMIT_MAX: '-1' })).toThrow();
    expect(() => parseEnv({ ...validBaseEnv, AUTH_RATE_LIMIT_MAX: '1001' })).toThrow();
  });

  it('validates TRUST_PROXY default (0), integer hops, and rejects negative or non-integer values', () => {
    const defaulted = parseEnv({ ...validBaseEnv, TRUST_PROXY: undefined });
    expect(defaulted.TRUST_PROXY).toBe(0);

    expect(parseEnv({ ...validBaseEnv, TRUST_PROXY: '1' }).TRUST_PROXY).toBe(1);
    expect(parseEnv({ ...validBaseEnv, TRUST_PROXY: '2' }).TRUST_PROXY).toBe(2);

    expect(() => parseEnv({ ...validBaseEnv, TRUST_PROXY: '-1' })).toThrow();
    expect(() => parseEnv({ ...validBaseEnv, TRUST_PROXY: '1.5' })).toThrow();
    expect(() => parseEnv({ ...validBaseEnv, TRUST_PROXY: 'true' })).toThrow();
    expect(() => parseEnv({ ...validBaseEnv, TRUST_PROXY: '11' })).toThrow();
  });

  it('validates BOOKING_RATE_LIMIT_MAX default (30), bounds, non-prod 0 override, and forbids 0 in production', () => {
    const defaulted = parseEnv({ ...validBaseEnv, BOOKING_RATE_LIMIT_MAX: undefined });
    expect(defaulted.BOOKING_RATE_LIMIT_MAX).toBe(30);

    const highLimit = parseEnv({ ...validBaseEnv, BOOKING_RATE_LIMIT_MAX: '500' });
    expect(highLimit.BOOKING_RATE_LIMIT_MAX).toBe(500);

    const testDisabled = parseEnv({
      ...validBaseEnv,
      NODE_ENV: 'test',
      BOOKING_RATE_LIMIT_MAX: '0',
    });
    expect(testDisabled.BOOKING_RATE_LIMIT_MAX).toBe(0);

    expect(() =>
      parseEnv({ ...validBaseEnv, NODE_ENV: 'production', BOOKING_RATE_LIMIT_MAX: '0' }),
    ).toThrow(/BOOKING_RATE_LIMIT_MAX/i);
    expect(() => parseEnv({ ...validBaseEnv, BOOKING_RATE_LIMIT_MAX: '-1' })).toThrow();
    expect(() => parseEnv({ ...validBaseEnv, BOOKING_RATE_LIMIT_MAX: '10001' })).toThrow();
  });
});
