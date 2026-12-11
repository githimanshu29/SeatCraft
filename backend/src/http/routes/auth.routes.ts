import { Router } from 'express';
import { formatErrorEnvelope } from '../../shared/errors.js';

/** Creates the /api/auth router (compile-only stub for A-01 RED). */
export function createAuthRouter(): Router {
  const router = Router();

  router.post('/register', (_req, res) => {
    const requestId = typeof res.locals.requestId === 'string' ? res.locals.requestId : 'unknown';
    res.status(501).json(formatErrorEnvelope('NOT_IMPLEMENTED', 'Not implemented', requestId));
  });

  return router;
}
