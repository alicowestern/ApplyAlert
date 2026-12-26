/**
 * Validation schemas for authentication payloads.
 */

import { z } from 'zod';

export const PASSWORD_MIN_LENGTH = 8;

const EmailSchema = z.string().trim().toLowerCase().email('Enter a valid email address').max(254);

export const RegisterSchema = z.object({
  email: EmailSchema,
  password: z
    .string()
    .min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters`)
    .max(128, 'Password is too long'),
});

export const LoginSchema = z.object({
  email: EmailSchema,
  password: z.string().min(1, 'Password is required').max(128),
});

export const LinkedInExchangeSchema = z.object({
  code: z.string().min(20).max(200),
  verifier: z.string().min(43).max(128),
});

/** Hex SHA-256 digest of the app's verifier. */
export const LinkedInChallengeSchema = z.string().regex(/^[a-f0-9]{64}$/);
