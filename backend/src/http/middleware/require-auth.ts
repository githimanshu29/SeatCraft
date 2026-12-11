import type { RequestHandler } from 'express';
import type { Pool } from 'pg';
import type { AppEnv } from '../../config/env.js';

export interface AuthMiddlewareDeps {
  pool: Pool;
  env: AppEnv;
}

/** Compile-only stub for JWT bearer authentication middleware (A-10..A-13 RED). */
export function createRequireAuth(_deps: AuthMiddlewareDeps): RequestHandler {
  return (_req, _res, next) => {
    next();
  };
}
