import { z } from 'zod';

const normalizedEmailSchema = z
  .string({ error: 'Email must be a string' })
  .trim()
  .min(1, { error: 'Email is required' })
  .max(254, { error: 'Email must be at most 254 characters' })
  .email({ error: 'Must be a valid email address' })
  .transform((value) => value.toLowerCase());

export const registerBodySchema = z.object({
  name: z
    .string({ error: 'Name must be a string' })
    .trim()
    .min(1, { error: 'Name is required' })
    .max(80, { error: 'Name must be at most 80 characters' }),
  email: normalizedEmailSchema,
  password: z
    .string({ error: 'Password must be a string' })
    .min(8, { error: 'Password must be at least 8 characters' })
    .max(128, { error: 'Password must be at most 128 characters' }),
});

export const loginBodySchema = z.object({
  email: normalizedEmailSchema,
  password: z
    .string({ error: 'Password must be a string' })
    .min(1, { error: 'Password is required' })
    .max(128, { error: 'Password must be at most 128 characters' }),
});

export type RegisterBody = z.infer<typeof registerBodySchema>;
export type LoginBody = z.infer<typeof loginBodySchema>;
