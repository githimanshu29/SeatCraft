import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { Pool } from 'pg';
import type { AppEnv } from '../../config/env.js';
import { createAuthRepository } from '../../modules/auth/auth.repository.js';
import { loginBodySchema, registerBodySchema } from '../../modules/auth/auth.schema.js';
import { createAuthService } from '../../modules/auth/auth.service.js';
import { AppError, formatErrorEnvelope } from '../../shared/errors.js';
import { getRequestId } from '../middleware/request-id.js';

export interface AuthRouterDeps {
  pool?: Pool;
  env?: AppEnv;
}

/** Creates the /api/auth router. */
export function createAuthRouter(deps?: AuthRouterDeps): Router {
  const router = Router();
  const rateLimitMax = deps?.env?.AUTH_RATE_LIMIT_MAX ?? 0;
  const trustProxyHops = deps?.env?.TRUST_PROXY ?? 0;

  if (rateLimitMax > 0) {
    router.use(
      rateLimit({
        windowMs: 60_000,
        limit: rateLimitMax,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        validate: trustProxyHops > 0 ? undefined : { xForwardedForHeader: false },
        handler: (_req, res) => {
          res
            .status(429)
            .json(
              formatErrorEnvelope(
                'RATE_LIMITED',
                'Too many authentication requests. Please try again later.',
                getRequestId(res),
              ),
            );
        },
      }),
    );
  }

  const authService =
    deps?.pool && deps?.env ? createAuthService(createAuthRepository(deps.pool), deps.env) : null;

  router.post('/register', async (req, res) => {
    const parsed = registerBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      throw AppError.fromZod(parsed.error);
    }

    if (!authService) {
      res
        .status(501)
        .json(formatErrorEnvelope('NOT_IMPLEMENTED', 'Not implemented', getRequestId(res)));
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
      res
        .status(501)
        .json(formatErrorEnvelope('NOT_IMPLEMENTED', 'Not implemented', getRequestId(res)));
      return;
    }

    const result = await authService.login(parsed.data);
    res.status(200).json(result);
  });

  return router;
}
