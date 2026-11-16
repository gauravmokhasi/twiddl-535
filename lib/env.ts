import { z } from "zod";

/**
 * Environment variable validation.
 *
 * Server-only module. Validates all required env vars at import time.
 * Fails safely (throws a clear error) when required server configuration is
 * missing, rather than silently proceeding with undefined values.
 *
 * Public (NEXT_PUBLIC_*) values are exposed to the browser and intentionally
 * contain no secrets. Server-only values must never reach the client.
 */

const envSchema = z.object({
  // Public — safe for browser
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  NEXT_PUBLIC_SITE_URL: z.string().url(),
  NEXT_PUBLIC_POSTHOG_HOST: z.string().url().optional(),
  NEXT_PUBLIC_POSTHOG_KEY: z.string().optional(),

  // Server-only — secrets
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  BREVO_SMTP_HOST: z.string().optional(),
  BREVO_SMTP_PORT: z.string().optional(),
  BREVO_SMTP_USER: z.string().optional(),
  BREVO_SMTP_PASSWORD: z.string().optional(),
  BREVO_FROM_EMAIL: z.string().email().optional(),
  BREVO_FROM_NAME: z.string().optional(),

  // Security
  GUEST_SESSION_SECRET: z.string().min(32),
  ADMIN_BOOTSTRAP_EMAIL: z.string().email(),
  CRON_SECRET: z.string().min(32).optional(),
  CONGRESS_GOV_API_KEY: z.string().optional(),
  ADMIN_NOTIFICATION_EMAIL: z.string().email().optional(),

  // Environment
  NODE_ENV: z.enum(["development", "staging", "production"]).default("development"),
  AUTH_CALLBACK_ALLOWLIST: z.string().default(""),
});

type Env = z.infer<typeof envSchema>;

let _env: Env;

/**
 * Returns validated environment. Throws on first import if validation fails.
 * Safe to call multiple times; caches after first successful validation.
 */
export function getEnv(): Env {
  if (_env) return _env;

  const raw = {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    NEXT_PUBLIC_POSTHOG_HOST: process.env.NEXT_PUBLIC_POSTHOG_HOST,
    NEXT_PUBLIC_POSTHOG_KEY: process.env.NEXT_PUBLIC_POSTHOG_KEY,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    BREVO_SMTP_HOST: process.env.BREVO_SMTP_HOST,
    BREVO_SMTP_PORT: process.env.BREVO_SMTP_PORT,
    BREVO_SMTP_USER: process.env.BREVO_SMTP_USER,
    BREVO_SMTP_PASSWORD: process.env.BREVO_SMTP_PASSWORD,
    BREVO_FROM_EMAIL: process.env.BREVO_FROM_EMAIL,
    BREVO_FROM_NAME: process.env.BREVO_FROM_NAME,
    GUEST_SESSION_SECRET: process.env.GUEST_SESSION_SECRET,
    ADMIN_BOOTSTRAP_EMAIL: process.env.ADMIN_BOOTSTRAP_EMAIL,
    NODE_ENV: process.env.NODE_ENV,
    AUTH_CALLBACK_ALLOWLIST: process.env.AUTH_CALLBACK_ALLOWLIST,
  };

  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const missing = result.error.issues
      .map((i) => i.path.join("."))
      .join(", ");
    throw new Error(
      `[env] Missing or invalid required configuration: ${missing}. ` +
        "Check .env.local and docs/ENV_VARS.md. Server will not start without valid config."
    );
  }

  _env = result.data;
  return _env;
}

/**
 * Returns only the public-safe subset of env for client-side use.
 * Never includes secrets.
 */
export function getPublicEnv() {
  const e = getEnv();
  return {
    NEXT_PUBLIC_SUPABASE_URL: e.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: e.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_SITE_URL: e.NEXT_PUBLIC_SITE_URL,
    NEXT_PUBLIC_POSTHOG_HOST: e.NEXT_PUBLIC_POSTHOG_HOST,
    NEXT_PUBLIC_POSTHOG_KEY: e.NEXT_PUBLIC_POSTHOG_KEY,
  };
}

/** Returns the parsed auth callback allowlist as an array of strings. */
export function getAuthCallbackAllowlist(): string[] {
  const e = getEnv();
  return e.AUTH_CALLBACK_ALLOWLIST
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export type { Env };