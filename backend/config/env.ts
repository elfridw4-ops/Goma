import crypto from 'node:crypto';
import { z } from 'zod';

const ServerEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  APP_URL: z.string().optional().default(''),
  CORS_ORIGIN: z.string().optional().default(''),
  DATABASE_URL: z.string().optional().default(''),
  DATABASE_SSL: z.string().optional().default('true'),
  SUPABASE_URL: z.string().optional().default(''),
  SUPABASE_ANON_KEY: z.string().optional().default(''),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(''),
  SUPABASE_JWT_SECRET: z.string().optional().default(''),
  JWT_SECRET: z.string().optional().default(''),
  JWT_ISSUER: z.string().optional().default('goma-delano-api'),
  UPSTASH_REDIS_REST_URL: z.string().optional().default(''),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional().default(''),
  FEDAPAY_ENV: z.enum(['sandbox', 'live']).default('sandbox'),
  FEDAPAY_SECRET_KEY: z.string().optional().default(''),
  FEDAPAY_WEBHOOK_SECRET: z.string().optional().default(''),
  RESEND_API_KEY: z.string().optional().default(''),
  RESEND_FROM_EMAIL: z.string().optional().default('commandes@goma.bj'),
  AFRICASTALKING_API_KEY: z.string().optional().default(''),
  AFRICASTALKING_USERNAME: z.string().optional().default(''),
  AFRICASTALKING_SENDER_ID: z.string().optional().default('GOMA'),
});

const parsed = ServerEnvSchema.safeParse(process.env);
const rawEnv = parsed.success ? parsed.data : ServerEnvSchema.parse({});

// Ephemeral fallback secret for local preview when JWT_SECRET is not set in environment.
// Never hardcoded as a literal string; regenerated per runtime process if env is empty.
const runtimeEphemeralSecret = crypto.randomBytes(32).toString('hex');

export const BOOTSTRAP_SUPER_ADMIN_EMAIL = 'gil412615@gmail.com';

export const serverEnv = {
  ...rawEnv,
  effectiveJwtSecret:
    rawEnv.JWT_SECRET.trim().length >= 16
      ? rawEnv.JWT_SECRET.trim()
      : runtimeEphemeralSecret,
  hasDatabaseUrl: Boolean(rawEnv.DATABASE_URL.trim()),
  hasUpstashRedis: Boolean(
    rawEnv.UPSTASH_REDIS_REST_URL.trim() && rawEnv.UPSTASH_REDIS_REST_TOKEN.trim(),
  ),
  hasSupabase: Boolean(rawEnv.SUPABASE_URL.trim()),
  allowedCorsOrigins: rawEnv.CORS_ORIGIN.split(',')
    .map((s) => s.trim())
    .filter(Boolean),
};
