import argon2 from 'argon2';

const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const;

let dummyHashPromise: Promise<string> | null = null;

/** Hashes a plaintext password using Argon2id with OWASP baseline parameters. */
export async function hashPassword(plainText: string): Promise<string> {
  return argon2.hash(plainText, ARGON2_OPTIONS);
}

/** Verifies a plaintext password against an Argon2id PHC hash string. */
export async function verifyPassword(hash: string, plainText: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plainText);
  } catch {
    return false;
  }
}

/** Lazily generates and caches a dummy Argon2id hash matching our cost parameters for timing safety. */
export function getDummyPasswordHash(): Promise<string> {
  if (!dummyHashPromise) {
    dummyHashPromise = hashPassword('seatcraft-dummy-timing-guard');
  }
  return dummyHashPromise;
}
