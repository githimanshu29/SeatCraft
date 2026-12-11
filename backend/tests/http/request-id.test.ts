import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { requestIdMiddleware } from '../../src/http/middleware/request-id.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

describe('x-request-id hardening (C-02)', () => {
  const app = createApp();

  it('propagates valid incoming x-request-id consistently across header and error envelope', async () => {
    const res = await request(app).get('/does-not-exist').set('x-request-id', 'req-abc_123.01');

    expect(res.status).toBe(404);
    expect(res.headers['x-request-id']).toBe('req-abc_123.01');
    expect(res.body.error.requestId).toBe('req-abc_123.01');
  });

  it.each([
    ['empty value', ''],
    ['whitespace only', '   '],
    ['excessive length', 'a'.repeat(129)],
    ['spaces inside value', 'req with spaces'],
    ['malformed characters', '<script>alert(1)</script>'],
  ])('replaces invalid HTTP x-request-id (%s) with a fresh UUID', async (_label, badId) => {
    const res = await request(app).get('/does-not-exist').set('x-request-id', badId);

    expect(res.status).toBe(404);
    expect(res.headers['x-request-id']).toMatch(UUID_REGEX);
    expect(res.body.error.requestId).toBe(res.headers['x-request-id']);
  });

  it.each(['bad\tid', 'bad\nid', 'bad\x00id'])(
    'replaces incoming control-character x-request-id with a fresh UUID',
    (controlId) => {
      const setHeader = vi.fn();
      const next = vi.fn() as unknown as NextFunction;
      const req = { header: () => controlId } as unknown as Request;
      const res = { locals: {}, setHeader } as unknown as Response;

      requestIdMiddleware(req, res, next);

      expect(res.locals.requestId).toMatch(UUID_REGEX);
      expect(setHeader).toHaveBeenCalledWith('x-request-id', res.locals.requestId);
    },
  );
});
