import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';

describe('POST /api/auth/register — input validation (A-01)', () => {
  const app = createApp();

  it.each([
    ['empty body', {}],
    ['blank name', { name: '   ', email: 'ada@example.com', password: 'password123' }],
    [
      'name over 80 chars',
      { name: 'a'.repeat(81), email: 'ada@example.com', password: 'password123' },
    ],
    ['malformed email', { name: 'Ada', email: 'not-an-email', password: 'password123' }],
    [
      'email over 254 chars',
      { name: 'Ada', email: `${'a'.repeat(245)}@example.com`, password: 'password123' },
    ],
    ['password under 8 chars', { name: 'Ada', email: 'ada@example.com', password: '1234567' }],
    [
      'password over 128 chars',
      { name: 'Ada', email: 'ada@example.com', password: 'a'.repeat(129) },
    ],
    ['non-string password', { name: 'Ada', email: 'ada@example.com', password: 12345678 }],
  ])('rejects %s with 400 VALIDATION_ERROR and field details', async (_label, body) => {
    const res = await request(app).post('/api/auth/register').send(body);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.requestId).toBe(res.headers['x-request-id']);
    expect(Array.isArray(res.body.error.details)).toBe(true);
    expect(res.body.error.details.length).toBeGreaterThan(0);
  });

  it('rejects malformed JSON with 400 VALIDATION_ERROR and >10kb body with 413 PAYLOAD_TOO_LARGE', async () => {
    const malformed = await request(app)
      .post('/api/auth/register')
      .set('content-type', 'application/json')
      .send('{"name": ');
    expect(malformed.status).toBe(400);
    expect(malformed.body.error.code).toBe('VALIDATION_ERROR');

    const oversized = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ada', email: 'ada@example.com', password: 'p'.repeat(12_000) });
    expect(oversized.status).toBe(413);
    expect(oversized.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });
});
