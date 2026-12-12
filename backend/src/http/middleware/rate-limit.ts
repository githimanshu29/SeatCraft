import type { RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { AppEnv } from '../../config/env.js';
import { formatErrorEnvelope } from '../../shared/errors.js';
import { getRequestId } from './request-id.js';

/** Creates a per-authenticated-user write rate limiter for booking/cancellation endpoints. */
export function createBookingWriteRateLimiter(env?: AppEnv): RequestHandler {
  const limitMax = env?.BOOKING_RATE_LIMIT_MAX ?? 0;
  if (limitMax <= 0) {
    return (_req, _res, next) => next();
  }

  return rateLimit({
    windowMs: 60_000,
    limit: limitMax,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    validate: {
      xForwardedForHeader: false,
      keyGeneratorIpFallback: false,
    },
    keyGenerator: (_req, res) => String(res.locals.user?.id ?? 'anonymous'),
    handler: (_req, res) => {
      res
        .status(429)
        .json(
          formatErrorEnvelope(
            'RATE_LIMITED',
            'Too many booking requests. Please try again later.',
            getRequestId(res),
          ),
        );
    },
  });
}
