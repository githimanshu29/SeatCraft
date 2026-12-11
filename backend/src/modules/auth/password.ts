import argon2 from 'argon2';

/** Hashes a plaintext password using Argon2id with OWASP baseline parameters. */
export async function hashPassword(plainText: string): Promise<string> {
  return argon2.hash(plainText, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
}

/** Compile-only stub for verifying an Argon2id password hash (A-07 RED). */
export async function verifyPassword(_hash: string, _plainText: string): Promise<boolean> {
  return false;
}
