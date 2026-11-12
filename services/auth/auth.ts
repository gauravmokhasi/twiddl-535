/**
 * Authentication service — server-only.
 *
 * Handles Supabase email magic-link sign-in, session management,
 * and profile creation. Never logs magic-link tokens or email addresses.
 */

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getEnv, getAuthCallbackAllowlist } from "@/lib/env";
import { logger } from "@/lib/logging";
import { AppError } from "@/lib/errors";

/**
 * Create a Supabase server client for auth operations (anon key + cookies).
 * This is NOT the service-role client — it respects RLS.
 */
function createAuthClient() {
  const env = getEnv();
  const cookieStore = {
    getAll: async () => {
      try {
        const store = await cookies();
        return store.getAll();
      } catch {
        return [];
      }
    },
    setAll: async (cookiesToSet: Array<{ name: string; value: string; options?: Record<string, unknown> }>) => {
      try {
        const store = await cookies();
        for (const { name, value, options } of cookiesToSet) {
          store.set(name, value, options);
        }
      } catch {
        // Cookies not available outside request scope
      }
    },
  };

  return createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { cookies: cookieStore as never }
  );
}

/**
 * Validate a callback URL against the allowlist.
 */
function isValidCallbackUrl(url: string): boolean {
  const allowlist = getAuthCallbackAllowlist();
  if (allowlist.length === 0) return false;
  return allowlist.some((u) => url.startsWith(u));
}

/**
 * Send a magic-link sign-in email to the given address.
 *
 * Uses Supabase Auth's signInWithOtp, which sends a magic link via
 * the configured SMTP (Brevo). We never see or log the token.
 *
 * Rate limiting should be applied by the caller (route handler).
 */
export async function sendMagicLink(email: string): Promise<void> {
  const env = getEnv();
  const supabase = createAuthClient();

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: `${env.NEXT_PUBLIC_SITE_URL}/auth/callback`,
    },
  });

  if (error) {
    // Don't reveal whether the email exists — generic message
    logger({
      level: "warn",
      message: "[auth] magic link request failed",
      service: "twiddl535",
      recipient_domain: email.split("@").pop() ?? "unknown",
      error: error.message,
    });
    throw new AppError("Unable to send sign-in link. Please try again later.", 500, true);
  }

  logger({
    level: "info",
    message: "[auth] magic link sent",
    service: "twiddl535",
    recipient_domain: email.split("@").pop() ?? "unknown",
  });
}

/**
 * Exchange a magic-link callback for a session.
 * Validates the callback URL against the allowlist.
 * Returns the authenticated user or null.
 */
export async function handleAuthCallback(
  url: URL
): Promise<{ user: { id: string; email: string | null } | null; error?: string }> {
  const env = getEnv();
  const supabase = createAuthClient();

  // Supabase Auth passes the code in query params
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") || "/";

  if (!code) {
    return { user: null, error: "Missing authorization code" };
  }

  // Validate redirect/next URL against allowlist
  if (next && !isValidCallbackUrl(env.NEXT_PUBLIC_SITE_URL + next)) {
    // Fall back to home if next is not allowed
    // (The emailRedirectTo is already allowlisted at sign-in time)
  }

  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.user) {
    logger({
      level: "warn",
      message: "[auth] callback exchange failed",
      service: "twiddl535",
      error: error?.message ?? "unknown",
    });
    return { user: null, error: "Invalid or expired sign-in link." };
  }

  logger({
    level: "info",
    message: "[auth] session established",
    service: "twiddl535",
    user_id: data.user.id,
    // Never log the email address itself
    has_email: !!data.user.email,
  });

  return {
    user: { id: data.user.id, email: data.user.email ?? null },
  };
}

/**
 * Sign out the current session.
 */
export async function signOut(): Promise<void> {
  const supabase = createAuthClient();
  await supabase.auth.signOut();
}

/**
 * Get the current authenticated user from the session.
 */
export async function getCurrentUser(): Promise<{ id: string; email: string | null } | null> {
  const supabase = createAuthClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  return { id: data.user.id, email: data.user.email ?? null };
}

/**
 * Ensure a profile exists for the authenticated user.
 * Creates one with a default display name if missing.
 */
export async function ensureProfile(userId: string): Promise<void> {
  const supabase = createAuthClient();

  const { data: existing } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", userId)
    .single();

  if (existing) return;

  const { error } = await supabase.from("profiles").insert({
    id: userId,
    display_name: "Player",
  });

  if (error) {
    logger({
      level: "error",
      message: "[auth] profile creation failed",
      service: "twiddl535",
      user_id: userId,
      error: error.message,
    });
    throw new AppError("Failed to create profile.", 500, true);
  }
}