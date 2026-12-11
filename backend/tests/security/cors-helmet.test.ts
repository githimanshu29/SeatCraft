import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { createTestEnv } from '../helpers/test-env.js';

describe('Security middleware — CORS & Helmet (C-10)', () => {
  const env = createTestEnv('postgresql://localhost:5432/unused', {
    CORS_ORIGINS: ['http://localhost:5173'],
  });
  const app = createApp({ env });

  it('sets Helmet security headers without breaking cross-origin API reads', async () => {
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('allows configured frontend origin and omits wildcard/disallowed origins', async () => {
    const allowed = await request(app).get('/health').set('Origin', 'http://localhost:5173');
    expect(allowed.status).toBe(200);
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(allowed.headers.vary).toContain('Origin');

    const disallowed = await request(app).get('/health').set('Origin', 'https://evil.example');
    expect(disallowed.status).toBe(200);
    expect(disallowed.headers['access-control-allow-origin']).toBeUndefined();

    const noOrigin = await request(app).get('/health');
    expect(noOrigin.status).toBe(200);
    expect(noOrigin.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('handles OPTIONS preflight for allowed origin with explicit methods and Authorization header', async () => {
    const preflight = await request(app)
      .options('/api/events')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'Authorization, Content-Type');

    expect(preflight.status).toBe(204);
    expect(preflight.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(preflight.headers['access-control-allow-methods']).toMatch(/GET.*POST.*PUT.*DELETE/);
    expect(preflight.headers['access-control-allow-headers']).toContain('Authorization');
    expect(preflight.headers['access-control-allow-headers']).toContain('Content-Type');
  });

  it('does not treat CORS as an auth bypass on protected event routes', async () => {
    const res = await request(app).get('/api/events').set('Origin', 'http://localhost:5173');
    expect(res.status).not.toBe(200);
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });
});
