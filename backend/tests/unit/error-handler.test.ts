import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';

describe('Central error handler (500 envelope)', () => {
  it('returns 500 INTERNAL JSON envelope without leaking error message or stack trace', async () => {
    const app = createApp({
      registerRoutes: (router) => {
        router.get('/boom', () => {
          throw new Error('SELECT password_hash FROM users failed');
        });
        router.get('/boom-async', async () => {
          throw new Error('async internal failure details');
        });
      },
    });

    const res = await request(app).get('/boom').set('x-request-id', 'req-err-1');
    expect(res.status).toBe(500);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body).toEqual({
      error: {
        code: 'INTERNAL',
        message: 'Internal server error',
        requestId: 'req-err-1',
      },
    });
    expect(res.text).not.toContain('SELECT password_hash');
    expect(res.text).not.toContain('error-handler.test.ts');

    const asyncRes = await request(app).get('/boom-async');
    expect(asyncRes.status).toBe(500);
    expect(asyncRes.body.error.code).toBe('INTERNAL');
    expect(asyncRes.text).not.toContain('async internal failure details');
  });
});
