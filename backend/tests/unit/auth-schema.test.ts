import { describe, expect, it } from 'vitest';
import { loginBodySchema, registerBodySchema } from '../../src/modules/auth/auth.schema.js';

describe('auth schemas (A-01..A-09)', () => {
  it('trims name/email and lowercases email in registerBodySchema', () => {
    const parsed = registerBodySchema.safeParse({
      name: '  Asha Menon  ',
      email: '  Asha@Example.COM ',
      password: 'Password123!',
    });

    expect(parsed).toEqual({
      success: true,
      data: {
        name: 'Asha Menon',
        email: 'asha@example.com',
        password: 'Password123!',
      },
    });
  });

  it.each([
    ['blank name', { name: '   ', email: 'a@b.com', password: 'Password123!' }],
    ['name > 80 chars', { name: 'n'.repeat(81), email: 'a@b.com', password: 'Password123!' }],
    ['invalid email', { name: 'Asha', email: 'not-an-email', password: 'Password123!' }],
    ['password < 8 chars', { name: 'Asha', email: 'a@b.com', password: 'short' }],
    ['password > 128 chars', { name: 'Asha', email: 'a@b.com', password: 'p'.repeat(129) }],
  ])('rejects invalid registration payload: %s', (_label, payload) => {
    expect(registerBodySchema.safeParse(payload).success).toBe(false);
  });

  it('lowercases email and validates login credentials', () => {
    expect(loginBodySchema.safeParse({ email: ' USER@EXAMPLE.COM ', password: 'x' })).toEqual({
      success: true,
      data: { email: 'user@example.com', password: 'x' },
    });
    expect(loginBodySchema.safeParse({ email: 'bad', password: '' }).success).toBe(false);
  });
});
