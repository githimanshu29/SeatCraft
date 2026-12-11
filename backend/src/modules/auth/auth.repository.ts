import { eq } from 'drizzle-orm';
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

export interface UserWithHash extends PublicUser {
  passwordHash: string;
}

export interface AuthRepository {
  createUser(input: { name: string; email: string; passwordHash: string }): Promise<PublicUser>;
  findUserByEmail(email: string): Promise<UserWithHash | null>;
  findUserById(id: string): Promise<PublicUser | null>;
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

    async findUserByEmail(email) {
      const [found] = await db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          role: users.role,
          passwordHash: users.passwordHash,
        })
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

      if (!found) {
        return null;
      }

      return {
        id: found.id,
        name: found.name,
        email: found.email,
        role: found.role as 'user' | 'admin',
        passwordHash: found.passwordHash,
      };
    },

    async findUserById(id) {
      const [found] = await db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          role: users.role,
        })
        .from(users)
        .where(eq(users.id, id))
        .limit(1);

      if (!found) {
        return null;
      }

      return {
        id: found.id,
        name: found.name,
        email: found.email,
        role: found.role as 'user' | 'admin',
      };
    },
  };
}
