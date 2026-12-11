import { drizzle } from 'drizzle-orm/node-postgres';
import type { Pool } from 'pg';
import { isUniqueViolation } from '../../db/postgres-errors.js';
import { users } from '../../db/schema.js';
import { AppError } from '../../shared/errors.js';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
}

export interface AuthRepository {
  createUser(input: { name: string; email: string; passwordHash: string }): Promise<PublicUser>;
}

/** Creates PostgreSQL-backed persistence operations for authentication. */
export function createAuthRepository(pool: Pool): AuthRepository {
  const db = drizzle(pool);

  return {
    async createUser({ name, email, passwordHash }) {
      try {
        const [created] = await db
          .insert(users)
          .values({
            name,
            email,
            passwordHash,
            role: 'user',
          })
          .returning({
            id: users.id,
            name: users.name,
            email: users.email,
            role: users.role,
          });

        if (!created) {
          throw new Error('User insert returned no row');
        }

        return {
          id: created.id,
          name: created.name,
          email: created.email,
          role: created.role as 'user' | 'admin',
        };
      } catch (err) {
        if (isUniqueViolation(err)) {
          throw new AppError(409, 'EMAIL_TAKEN', 'Email is already registered');
        }
        throw err;
      }
    },
  };
}
