import { z } from 'zod';

export const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string().url(),
  // Only needed for browser clients; the mobile app does not use CORS
  CORS_ORIGIN: z.string().optional(),
  SMTP_URL: z.string().optional(),
  MAIL_FROM: z.string().optional(),
  // AI imports each user may run per 24 hours
  AI_DAILY_LIMIT: z.coerce.number().int().positive().default(30),
  // One of these turns on AI import; Gemini is used if both are set
  GEMINI_API_KEY: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  AI_MODEL: z.string().optional(), // Replaces the default models; comma-separated, tried in order
  // LinkedIn sign-in is offered only when all three are set
  PUBLIC_API_URL: z.string().url().optional().or(z.literal('')),
  LINKEDIN_CLIENT_ID: z.string().optional(),
  LINKEDIN_CLIENT_SECRET: z.string().optional(),
}).superRefine((env, ctx) => {
  const need = (key: string, why: string) => ctx.addIssue({ code: 'custom', path: [key], message: why });
  if (env.NODE_ENV === 'production' && !env.GEMINI_API_KEY && !env.OPENAI_API_KEY) {
    need('GEMINI_API_KEY', 'GEMINI_API_KEY or OPENAI_API_KEY is required in production');
  }
  if (env.SMTP_URL && !env.MAIL_FROM) need('MAIL_FROM', 'Required when SMTP_URL is set');
});

export type EnvConfig = z.infer<typeof EnvSchema>;

export const configuration = () => {
  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error('Invalid environment variables:', parsed.error.format());
    throw new Error('Environment configuration validation failed');
  }
  return parsed.data;
};
