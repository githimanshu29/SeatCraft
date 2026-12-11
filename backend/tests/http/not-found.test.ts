import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';

describe('Unknown routes (404 envelope)', () => {
  it('returns standard 404 error envelope with generated requestId', async () => {
    const app = createApp();

    const res = await request(app).get('/api/does-not-exist');

    expect(res.status).toBe(404);
    const headerRequestId = res.headers['x-request-id'];
    expect(typeof headerRequestId).toBe('string');
    expect(headerRequestId).toBeTruthy();
    expect(res.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: expect.any(String),
        requestId: headerRequestId,
      },
    });
  });

  it('echoes incoming x-request-id header in the 404 envelope', async () => {
    const app = createApp();

    const res = await request(app).get('/api/does-not-exist').set('x-request-id', 'trace-abc-123');

    expect(res.status).toBe(404);
    expect(res.headers['x-request-id']).toBe('trace-abc-123');
    expect(res.body.error.requestId).toBe('trace-abc-123');
  });
});
