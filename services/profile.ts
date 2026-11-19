/**
 * Profile service — server-only.
 *
 * Manages user-selected display names with validation and safe display handling.
 * Profile metadata is user-editable but never confers admin privileges.
 * Admin status is stored exclusively in admin_memberships (server-controlled).
 */

import { createServiceSupabaseClient } from "@/lib/supabase/server";
import { logger } from "@/lib/logging";
import { AppError } from "@/lib/errors";

export interface Profile {
  id: string;
  display_name: string;
  created_at: string;
  updated_at: string;
}

/** Validation limits for profile display names. */
export const DISPLAY_NAME_MIN_LENGTH = 2;
export const DISPLAY_NAME_MAX_LENGTH = 30;
export const DISPLAY_NAME_REGEX = /^[a-zA-Z0-9_\- .]+$/;

/**
 * Validate a proposed display name.
 * Returns { valid: true } or { valid: false, reason }.
 */
export function validateDisplayName(
  name: unknown
): { valid: true } | { valid: false; reason: string } {
  if (typeof name !== "string") {
    return { valid: false, reason: "Display name must be a string." };
  }

  const trimmed = name.trim();

  if (trimmed.length < DISPLAY_NAME_MIN_LENGTH) {
    return {
      valid: false,
      reason: `Display name must be at least ${DISPLAY_NAME_MIN_LENGTH} characters.`,
    };
  }

  if (trimmed.length > DISPLAY_NAME_MAX_LENGTH) {
    return {
      valid: false,
      reason: `Display name must be at most ${DISPLAY_NAME_MAX_LENGTH} characters.`,
    };
  }

  if (!DISPLAY_NAME_REGEX.test(trimmed)) {
    return {
      valid: false,
      reason:
        "Display name may only contain letters, numbers, spaces, hyphens, underscores, and periods.",
    };
  }

  // Prevent names that could impersonate system or admin
  const lower = trimmed.toLowerCase();
  const reserved = ["admin", "system", "twiddl535", "moderator"];
  if (reserved.includes(lower)) {
    return {
      valid: false,
      reason: "This display name is reserved.",
    };
  }

  return { valid: true };
}

/**
 * Get the current user's profile.
 */
export async function getProfile({
  supabase,
  userId,
}: {
  supabase: ReturnType<typeof createServiceSupabaseClient>;
  userId: string;
}): Promise<Profile | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, display_name, created_at, updated_at")
    .eq("id", userId)
    .single();

  if (error || !data) {
    return null;
  }

  return data as Profile;
}

/**
 * Update the current user's display name.
 * Requires server-side auth (the caller must pass an authenticated service client
 * context; RLS enforces auth.uid() = id).
 */
export async function updateDisplayName({
  supabase,
  userId,
  displayName,
}: {
  supabase: ReturnType<typeof createServiceSupabaseClient>;
  userId: string;
  displayName: string;
}): Promise<Profile> {
  const validation = validateDisplayName(displayName);
  if (!validation.valid) {
    throw new AppError(validation.reason, 400, true);
  }

  const trimmed = displayName.trim();

  const { data, error } = await supabase
    .from("profiles")
    .update({ display_name: trimmed, updated_at: new Date().toISOString() })
    .eq("id", userId)
    .select("id, display_name, created_at, updated_at")
    .single();

  if (error || !data) {
    throw new AppError("Failed to update display name.", 500, true);
  }

  logger({
    level: "info",
    message: "[profile] display name updated",
    service: "twiddl535",
    user_id: userId,
    // Never log the actual display name (PII)
    name_length: trimmed.length,
  });

  return data as Profile;
}

/**
 * Create a profile with a default display name if missing.
 * Used after sign-in.
 */
export async function ensureProfile({
  supabase,
  userId,
}: {
  supabase: ReturnType<typeof createServiceSupabaseClient>;
  userId: string;
}): Promise<Profile> {
  const existing = await getProfile({ supabase, userId });
  if (existing) return existing;

  const { data, error } = await supabase
    .from("profiles")
    .insert({ id: userId, display_name: "Player" })
    .select("id, display_name, created_at, updated_at")
    .single();

  if (error || !data) {
    throw new AppError("Failed to create profile.", 500, true);
  }

  return data as Profile;
}

/**
 * Convenience: create a service client and run an operation.
 */
export async function withAdminClient<T>(
  fn: (
    supabase: ReturnType<typeof createServiceSupabaseClient>
  ) => Promise<T>
): Promise<T> {
  const supabase = createServiceSupabaseClient();
  return fn(supabase);
}