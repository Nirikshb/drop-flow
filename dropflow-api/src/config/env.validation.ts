import { z } from 'zod';

/**
 * Environment contract.
 *
 * `@nestjs/config` accepts any Standard Schema and validates process.env at
 * bootstrap. Validation failures abort startup instead of surfacing later as
 * confusing runtime errors. Coercion turns env strings into real numbers.
 */
export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3001),
    DATABASE_URL: z.string().min(1),
    FRONTEND_URL: z.string().url().default('http://127.0.0.1:3000'),

    // Number of trusted proxy hops, or a comma-separated address list. Unset
    // means no proxy headers are trusted for rate limiting.
    TRUST_PROXY: z.string().optional(),

    // Required in production; a documented, non-secret development fallback
    // keeps local setup frictionless. Never reuse it outside development.
    SESSION_SECRET: z.string().min(32).optional(),

    // AES-256-GCM key for organization-owned storage credentials. Base64 of
    // exactly 32 bytes. Required in production; never reuse SESSION_SECRET.
    STORAGE_ENCRYPTION_KEY: z
      .string()
      .optional()
      .refine(
        (value) => !value || Buffer.from(value, 'base64').length === 32,
        { message: 'STORAGE_ENCRYPTION_KEY must be 32 bytes encoded as base64' },
      ),
    STORAGE_ENCRYPTION_KEY_VERSION: z.string().min(1).max(32).default('v1'),

    // Deployment-managed storage (legacy). Customer-owned connections do not
    // use these values.
    R2_ACCOUNT_ID: z.string().optional(),
    R2_ACCESS_KEY_ID: z.string().optional(),
    R2_SECRET_ACCESS_KEY: z.string().optional(),
    R2_BUCKET_NAME: z.string().optional(),
    R2_ENDPOINT: z.string().url().optional(),
    R2_PUBLIC_BASE_URL: z.string().url().optional(),

    // Transactional email via Brevo. Required in production; without a key,
    // development logs verification/reset links instead of sending email.
    BREVO_API_KEY: z.string().min(1).optional(),
    EMAIL_FROM_ADDRESS: z.email().optional(),
    EMAIL_FROM_NAME: z.string().min(1).max(100).default('Dropflow'),

    LOG_LEVEL: z.enum(['error', 'warn', 'log', 'debug', 'verbose']).default('log'),

    // Internal admin surface. Never expose this value to customers.
    ADMIN_SECRET: z.string().min(16).optional(),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production' && !env.SESSION_SECRET) {
      ctx.addIssue({
        code: 'custom',
        path: ['SESSION_SECRET'],
        message: 'SESSION_SECRET is required in production (min 32 characters)',
      });
    }
    if (env.NODE_ENV === 'production' && !env.BREVO_API_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: ['BREVO_API_KEY'],
        message: 'BREVO_API_KEY is required in production for transactional email',
      });
    }
    if (env.NODE_ENV === 'production' && !env.EMAIL_FROM_ADDRESS) {
      ctx.addIssue({
        code: 'custom',
        path: ['EMAIL_FROM_ADDRESS'],
        message: 'EMAIL_FROM_ADDRESS is required in production for transactional email',
      });
    }
    if (env.NODE_ENV === 'production' && !env.STORAGE_ENCRYPTION_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: ['STORAGE_ENCRYPTION_KEY'],
        message: 'STORAGE_ENCRYPTION_KEY is required in production for customer-owned storage',
      });
    }
  });

export type Env = z.infer<typeof envSchema>;
