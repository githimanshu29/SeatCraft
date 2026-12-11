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
