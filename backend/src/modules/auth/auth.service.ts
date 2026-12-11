import type { AppEnv } from '../../config/env.js';
import { AppError } from '../../shared/errors.js';
import type { AuthRepository, PublicUser } from './auth.repository.js';
import type { LoginBody, RegisterBody } from './auth.schema.js';
import { signAccessToken } from './jwt.js';
import * as passwordUtils from './password.js';

export interface AuthResult {
  user: PublicUser;
  token: string;
}

export interface AuthService {
  register(input: RegisterBody): Promise<AuthResult>;
  login(input: LoginBody): Promise<AuthResult>;
}

/** Orchestrates authentication use cases without HTTP dependencies. */
export function createAuthService(repo: AuthRepository, env: AppEnv): AuthService {
  return {
    async register(input) {
      const passwordHash = await passwordUtils.hashPassword(input.password);
      const user = await repo.createUser({
        name: input.name,
        email: input.email,
        passwordHash,
      });
      const token = signAccessToken(user.id, env);
      return { user, token };
    },

    async login(input) {
      const found = await repo.findUserByEmail(input.email);
      const targetHash = found ? found.passwordHash : await passwordUtils.getDummyPasswordHash();
      const valid = await passwordUtils.verifyPassword(targetHash, input.password);

      if (!found || !valid) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
      }

      const user: PublicUser = {
        id: found.id,
        name: found.name,
        email: found.email,
        role: found.role,
      };
      const token = signAccessToken(user.id, env);
      return { user, token };
    },
  };
}
