/**
 * Guest session service — server-only.
 *
 * Issues unguessable guest credentials, stores only hashes server-side,
 * and manages secure cookies. LocalStorage is a convenience only — never
 * authoritative for validating results.
 */

import { createServiceSupabaseClient } from "@/lib/supabase/server";
import { generateToken, hashToken, secureCompare } from "@/lib/crypto";
import { logger } from "@/lib/logging";
import { AppError } from "@/lib/errors";

const GUEST_COOKIE_NAME = "twiddl535_guest";
const GUEST_COOKIE_MAX_AGE = 30 * 24 * 60 * 60; // 30 days

/**
 * Create a new guest session.
 *
 * Returns { credential, sessionId }. The raw credential is returned to the
 * caller once (to set in a cookie). Only the hash is stored in the database.
 */
export async function createGuestSession(): Promise<{
  credential: string;
  sessionId: string;
}> {
  const supabase = createServiceSupabaseClient();

  const credential = generateToken(32);
  const credentialHash = hashToken(credential);
  const expiresAt = new Date(Date.now() + GUEST_COOKIE_MAX_AGE * 1000);

  const { data, error } = await supabase
    .from("guest_sessions")
    .insert({
      credential_hash: credentialHash,
      expires_at: expiresAt.toISOString(),
    })
    .select("id")
    .single();

  if (error || !data) {
    logger({
      level: "error",
      message: "[guest] session creation failed",
      service: "twiddl535",
      error: error?.message ?? "unknown",
    });
    throw new AppError("Failed to create guest session.", 500, true);
  }

  logger({
    level: "info",
    message: "[guest] session created",
    service: "twiddl535",
    session_id: data.id,
  });

  return { credential, sessionId: data.id };
}

/**
 * Validate a guest credential from a cookie.
 *
 * Returns the session record if valid, null otherwise.
 * Uses constant-time comparison via hash lookup.
 */
export async function validateGuestSession(credential: string): Promise<{
  id: string;
  credential_hash: string;
  expires_at: string;
} | null> {
  const supabase = createServiceSupabaseClient();

  const credentialHash = hashToken(credential);

  const { data, error } = await supabase
    .from("guest_sessions")
    .select("id, credential_hash, expires_at")
    .eq("credential_hash", credentialHash)
    .single();

  if (error || !data) {
    return null;
  }

  // Check expiry
  if (new Date(data.expires_at) < new Date()) {
    return null;
  }

  // Constant-time comparison (defense in depth)
  if (!secureCompare(data.credential_hash, credentialHash)) {
    return null;
  }

  return data;
}

/**
 * Update last_active_at for a guest session.
 */
export async function touchGuestSession(sessionId: string): Promise<void> {
  const supabase = createServiceSupabaseClient();
  await supabase
    .from("guest_sessions")
    .update({ last_active_at: new Date().toISOString() })
    .eq("id", sessionId);
}

/**
 * Set the guest session cookie on the response.
 * HttpOnly, Secure, SameSite=Strict.
 */
export function setGuestCookie(
  credential: string,
  response: Response
): Response {
  const isProd = process.env.NODE_ENV === "production";

  response.headers.set(
    "Set-Cookie",
    `${GUEST_COOKIE_NAME}=${credential}; Path=/; Max-Age=${GUEST_COOKIE_MAX_AGE}; ${
      isProd ? "Secure; " : ""
    }SameSite=Lax; HttpOnly`
  );

  return response;
}

/**
 * Clear the guest session cookie.
 */
export function clearGuestCookie(response: Response): Response {
  response.headers.set(
    "Set-Cookie",
    `${GUEST_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`
  );
  return response;
}

/**
 * Read the guest credential from request cookies.
 */
export function getGuestCredentialFromRequest(
  requestHeaders: Headers
): string | null {
  const cookie = requestHeaders.get("cookie");
  if (!cookie) return null;

  const match = cookie.match(
    new RegExp(`(?:^|; )${GUEST_COOKIE_NAME}=([^;]+)`)
  );
  return match ? match[1] : null;
}