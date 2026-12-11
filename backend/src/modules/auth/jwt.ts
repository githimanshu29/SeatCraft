import jwt, { type SignOptions } from 'jsonwebtoken';
import type { AppEnv } from '../../config/env.js';

/** Signs a short-lived HS256 bearer access token carrying only the user subject ID. */
export function signAccessToken(userId: string, env: AppEnv): string {
  const options: SignOptions = {
    algorithm: 'HS256',
    subject: userId,
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  };
  return jwt.sign({}, env.JWT_SECRET, options);
}
