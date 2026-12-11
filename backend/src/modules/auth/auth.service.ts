import type { AppEnv } from '../../config/env.js';
import type { AuthRepository, PublicUser } from './auth.repository.js';
import type { RegisterBody } from './auth.schema.js';
import { signAccessToken } from './jwt.js';
import { hashPassword } from './password.js';

export interface AuthResult {
  user: PublicUser;
  token: string;
}

export interface AuthService {
  register(input: RegisterBody): Promise<AuthResult>;
}

/** Orchestrates authentication use cases without HTTP dependencies. */
export function createAuthService(repo: AuthRepository, env: AppEnv): AuthService {
  return {
    async register(input) {
      const passwordHash = await hashPassword(input.password);
      const user = await repo.createUser({
        name: input.name,
        email: input.email,
        passwordHash,
      });
      const token = signAccessToken(user.id, env);
      return { user, token };
    },
  };
}
