import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5001),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  RENDER_EXTERNAL_URL: z.string().optional().default(''),
  COOKIE_SAMESITE: z.enum(['strict', 'lax', 'none']).optional(),
  MONGODB_URI: z.string().default(''),
  MONGODB_DB_NAME: z.string().default('artisanflow'),
  JWT_ACCESS_SECRET: z.string().min(16).default('artisanflow_test_access_secret_min_32_chars_123456'),
  JWT_REFRESH_SECRET: z.string().min(16).default('artisanflow_test_refresh_secret_min_32_chars_789012'),
  COOKIE_DOMAIN: z.string().default('localhost'),
  OTP_PROVIDER: z.enum(['console', 'msg91', 'twilio']).default('console'),
  SMS_SENDER_ID: z.string().default('AFLOW'),
  WHATSAPP_PROVIDER: z.enum(['console', 'meta']).default('console'),
  PAYMENT_PROVIDER: z.enum(['mock', 'razorpay', 'payu', 'stripe']).default('mock'),
  RAZORPAY_KEY_ID: z.string().optional().default(''),
  RAZORPAY_KEY_SECRET: z.string().optional().default(''),
  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  UPLOAD_DIR: z.string().default('./uploads'),
  AI_SERVICE_URL: z.string().default('http://localhost:8000'),
  SEED_RANDOM_SEED: z.coerce.number().int().default(42),
  PII_ENCRYPTION_KEY: z.string().default('artisanflow_aes256_dev_key_32_by'),
});

export type EnvConfig = z.infer<typeof envSchema>;

let cachedEnv: EnvConfig | null = null;

export function getEnv(): EnvConfig {
  if (!cachedEnv) {
    const parsed = envSchema.safeParse(process.env);
    if (!parsed.success) {
      throw new Error(`Invalid environment configuration: ${parsed.error.message}`);
    }
    cachedEnv = parsed.data;
  }
  return cachedEnv;
}

export function maskMongoUri(uri: string): string {
  if (!uri) return '<empty>';
  return uri.replace(/(mongodb(?:\+srv)?:\/\/)([^@]+)@/, '$1***:***@');
}

/** Shared auth cookie options supporting both local dev and cross-site Vercel/Render production hosting. */
export function getAuthCookieOptions(
  maxAgeMs: number,
  httpOnly = true,
  req?: { headers?: { origin?: string; host?: string } },
) {
  const env = getEnv();
  const isProd = env.NODE_ENV === 'production';
  const origin = req?.headers?.origin;
  const host = req?.headers?.host;
  let isCrossOriginHttps = false;
  if (origin && host && origin.startsWith('https://')) {
    try {
      isCrossOriginHttps = new URL(origin).host !== host;
    } catch {
      isCrossOriginHttps = false;
    }
  }
  const sameSite = env.COOKIE_SAMESITE ?? (isProd ? (isCrossOriginHttps ? 'none' : 'lax') : 'strict');
  return {
    httpOnly,
    secure: isProd || sameSite === 'none',
    sameSite,
    path: '/',
    maxAge: maxAgeMs,
  } as const;
}

/** Determine whether a request Origin is permitted by CLIENT_ORIGIN, RENDER_EXTERNAL_URL, Vercel domain, or localhost in dev. */
export function isCorsOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return true;
  const env = getEnv();
  const configured = [
    ...env.CLIENT_ORIGIN.split(',').map((o) => o.trim()),
    env.RENDER_EXTERNAL_URL.trim(),
  ].filter(Boolean);
  if (configured.includes(origin)) return true;
  // Allow Vercel production and preview deployments for ArtisanFlow
  if (/^https:\/\/artisan[-a-z0-9]*\.vercel\.app$/i.test(origin)) {
    return true;
  }
  if (env.NODE_ENV !== 'production') {
    return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
  }
  return false;
}

/** Express/Socket.IO CORS origin callback handler. */
export function corsOriginCallback(
  origin: string | undefined,
  callback: (err: Error | null, allow?: boolean) => void,
): void {
  callback(null, isCorsOriginAllowed(origin));
}
