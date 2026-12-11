import { Writable } from 'node:stream';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { createErrorHandler } from '../../src/http/middleware/error-handler.js';
import { AppError } from '../../src/shared/errors.js';
import { createLogger } from '../../src/shared/logger.js';

function createMemoryLogSink() {
  const chunks: string[] = [];
  const stream = new Writable({
    write(chunk, _enc, cb) {
      chunks.push(chunk.toString());
      cb();
    },
  });
  return { stream, chunks };
}

describe('Central error handler — headersSent & safe logging (Gap Slice 2)', () => {
  it('delegates to next(err) when headers have already been sent', () => {
    const { stream } = createMemoryLogSink();
    const handler = createErrorHandler(createLogger({ destination: stream }));
    const err = new Error('stream aborted');
    const next = vi.fn() as unknown as NextFunction;
    const res = { headersSent: true, locals: {} } as unknown as Response;

    handler(err, {} as Request, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith(err);
  });

  it('logs 500 internal errors with requestId while redacting Authorization and secrets', async () => {
    const { stream, chunks } = createMemoryLogSink();
    const logger = createLogger({ destination: stream });
    const app = createApp({
      logger,
      registerRoutes: (router) => {
        router.get('/boom', () => {
          throw new Error('database timeout');
        });
        router.get('/client-err', () => {
          throw new AppError(404, 'NOT_FOUND', 'missing');
        });
      },
    });

    await request(app).get('/client-err').set('x-request-id', 'req-404');
    expect(chunks).toHaveLength(0);

    const res = await request(app)
      .get('/boom?token=query-secret-val')
      .set('x-request-id', 'req-500-log')
      .set('authorization', 'Bearer super-secret-jwt-token')
      .set('cookie', 'session=super-secret-cookie')
      .set('x-api-key', 'custom-api-secret');

    expect(res.status).toBe(500);
    const joined = chunks.join('\n');
    expect(joined).toContain('req-500-log');
    expect(joined).toContain('database timeout');
    expect(joined).toContain('/boom');
    expect(joined).not.toContain('super-secret-jwt-token');
    expect(joined).not.toContain('super-secret-cookie');
    expect(joined).not.toContain('custom-api-secret');
    expect(joined).not.toContain('query-secret-val');
  });
});
