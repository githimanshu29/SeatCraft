import type { RequestHandler } from 'express';
import type { PublicUser } from '../../modules/auth/auth.repository.js';
import { AppError } from '../../shared/errors.js';

/** Authorizes requests strictly from the DB-loaded user role attached by requireAuth. */
export function requireRole(role: 'user' | 'admin'): RequestHandler {
  return (_req, res, next) => {
    const user = res.locals.user as PublicUser | undefined;
    if (!user) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Authentication required');
    }
    if (user.role !== role) {
      throw new AppError(403, 'FORBIDDEN', 'Insufficient permissions');
    }
    next();
  };
}
