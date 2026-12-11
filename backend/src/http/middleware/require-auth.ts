import type { RequestHandler } from 'express';
import type { Pool } from 'pg';
import type { AppEnv } from '../../config/env.js';
import { createAuthRepository } from '../../modules/auth/auth.repository.js';
import { verifyAccessToken } from '../../modules/auth/jwt.js';
import { AppError } from '../../shared/errors.js';

export interface AuthMiddlewareDeps {
  pool: Pool;
  env: AppEnv;
}

function extractBearerToken(headerValue: string | string[] | undefined): string {
  if (typeof headerValue !== 'string') {
    throw new AppError(401, 'UNAUTHENTICATED', 'Authentication required');
  }
  const match = /^Bearer\s+(\S+)$/.exec(headerValue.trim());
  if (!match?.[1]) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Authentication required');
  }
  return match[1];
}

/** Verifies Bearer HS256 JWT and loads authoritative user + role from PostgreSQL per request. */
export function createRequireAuth({ pool, env }: AuthMiddlewareDeps): RequestHandler {
  const repo = createAuthRepository(pool);

  return async (req, res, next) => {
    const token = extractBearerToken(req.headers.authorization);
    const userId = verifyAccessToken(token, env);
    const user = await repo.findUserById(userId);
    if (!user) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Authentication required');
    }
    res.locals.user = user;
    next();
  };
}
