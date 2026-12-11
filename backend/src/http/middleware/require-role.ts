import type { RequestHandler } from 'express';

/** Compile-only stub for role-based authorization middleware (A-14..A-15 RED). */
export function requireRole(_role: 'user' | 'admin'): RequestHandler {
  return (_req, _res, next) => {
    next();
  };
}
