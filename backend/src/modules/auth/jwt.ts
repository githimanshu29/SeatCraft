import jwt, { type SignOptions } from 'jsonwebtoken';
import { z } from 'zod';
import type { AppEnv } from '../../config/env.js';
import { AppError } from '../../shared/errors.js';

const uuidSchema = z.string().uuid();

/** Signs a short-lived HS256 bearer access token carrying only the user subject ID. */
export function signAccessToken(userId: string, env: AppEnv): string {
  const options: SignOptions = {
    algorithm: 'HS256',
    subject: userId,
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  };
  return jwt.sign({}, env.JWT_SECRET, options);
}

/** Verifies an HS256 JWT bearer token and returns the validated UUID subject claim. */
export function verifyAccessToken(token: string, env: AppEnv): string {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ['HS256'],
    });
    if (typeof decoded !== 'object' || decoded === null || typeof decoded.sub !== 'string') {
      throw new AppError(401, 'UNAUTHENTICATED', 'Authentication required');
    }
    const parsedSub = uuidSchema.safeParse(decoded.sub);
    if (!parsedSub.success) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Authentication required');
    }
    return parsedSub.data;
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    throw new AppError(401, 'UNAUTHENTICATED', 'Authentication required');
  }
}
