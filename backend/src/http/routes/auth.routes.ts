import { Router } from 'express';
import type { Pool } from 'pg';
import type { AppEnv } from '../../config/env.js';
import { createAuthRepository } from '../../modules/auth/auth.repository.js';
import { loginBodySchema, registerBodySchema } from '../../modules/auth/auth.schema.js';
import { createAuthService } from '../../modules/auth/auth.service.js';
import { AppError, formatErrorEnvelope } from '../../shared/errors.js';

export interface AuthRouterDeps {
  pool?: Pool;
  env?: AppEnv;
}

/** Creates the /api/auth router. */
export function createAuthRouter(deps?: AuthRouterDeps): Router {
  const router = Router();
  const authService =
    deps?.pool && deps?.env ? createAuthService(createAuthRepository(deps.pool), deps.env) : null;

  router.post('/register', async (req, res) => {
    const parsed = registerBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      throw AppError.fromZod(parsed.error);
    }

    if (!authService) {
      const requestId = typeof res.locals.requestId === 'string' ? res.locals.requestId : 'unknown';
      res.status(501).json(formatErrorEnvelope('NOT_IMPLEMENTED', 'Not implemented', requestId));
      return;
    }

    const result = await authService.register(parsed.data);
    res.status(201).json(result);
  });

  router.post('/login', async (req, res) => {
    const parsed = loginBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      throw AppError.fromZod(parsed.error);
    }

    if (!authService) {
      const requestId = typeof res.locals.requestId === 'string' ? res.locals.requestId : 'unknown';
      res.status(501).json(formatErrorEnvelope('NOT_IMPLEMENTED', 'Not implemented', requestId));
      return;
    }

    const result = await authService.login(parsed.data);
    res.status(200).json(result);
  });

  return router;
}
