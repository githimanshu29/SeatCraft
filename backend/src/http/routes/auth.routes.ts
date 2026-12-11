import { Router } from 'express';
import { registerBodySchema } from '../../modules/auth/auth.schema.js';
import { AppError, formatErrorEnvelope } from '../../shared/errors.js';

/** Creates the /api/auth router. */
export function createAuthRouter(): Router {
  const router = Router();

  router.post('/register', (req, res) => {
    const parsed = registerBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      throw AppError.fromZod(parsed.error);
    }

    const requestId = typeof res.locals.requestId === 'string' ? res.locals.requestId : 'unknown';
    res.status(501).json(formatErrorEnvelope('NOT_IMPLEMENTED', 'Not implemented', requestId));
  });

  return router;
}
