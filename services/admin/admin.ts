/**
 * Admin authorization service — server-only.
 *
 * Admin status is stored in admin_memberships (server-controlled), never
 * in user-editable profile metadata. Users cannot set their own admin role.
 */

import { createServiceSupabaseClient } from "@/lib/supabase/server";
import { logger } from "@/lib/logging";
import { AppError } from "@/lib/errors";

/**
 * Check if a user is an admin.
 * Uses service-role client to bypass RLS (admin check is privileged).
 */
export async function isAdmin(userId: string): Promise<boolean> {
  const supabase = createServiceSupabaseClient();

  const { data, error } = await supabase
    .from("admin_memberships")
    .select("user_id")
    .eq("user_id", userId)
    .single();

  if (error || !data) {
    return false;
  }

  return true;
}

/**
 * Require admin authorization. Throws ForbiddenError if not admin.
 */
export async function requireAdmin(userId: string): Promise<void> {
  const admin = await isAdmin(userId);
  if (!admin) {
    logger({
      level: "warn",
      message: "[admin] unauthorized access attempt",
      service: "twiddl535",
      user_id: userId,
    });
    throw new AppError("Admin access required.", 403, true);
  }
}

/**
 * Bootstrap the first admin user.
 * Should only be run once, server-side, never via a public endpoint.
 */
export async function bootstrapAdmin(email: string): Promise<void> {
  const supabase = createServiceSupabaseClient();

  // Check if any admin already exists
  const { data: existing } = await supabase
    .from("admin_memberships")
    .select("user_id")
    .limit(1)
    .single();

  if (existing) {
    logger({
      level: "warn",
      message: "[admin] bootstrap skipped — admin already exists",
      service: "twiddl535",
    });
    return;
  }

  // Find the user by email in auth.users via service role
  const { data: users, error: listError } = await supabase.auth.admin.listUsers();

  if (listError) {
    throw new AppError("Failed to list users for admin bootstrap.", 500, true);
  }

  const targetUser = users.users.find((u) => u.email === email);
  if (!targetUser) {
    throw new AppError(
      `No user found with email ${email}. Have them sign in first via magic link.`,
      404,
      true
    );
  }

  const { error } = await supabase.from("admin_memberships").insert({
    user_id: targetUser.id,
    granted_by: targetUser.id, // self-granted bootstrap
    reason: "Initial admin bootstrap",
  });

  if (error) {
    logger({
      level: "error",
      message: "[admin] bootstrap failed",
      service: "twiddl535",
      error: error.message,
    });
    throw new AppError("Failed to bootstrap admin.", 500, true);
  }

  logger({
    level: "info",
    message: "[admin] bootstrap complete",
    service: "twiddl535",
    user_id: targetUser.id,
    email_domain: email.split("@").pop() ?? "unknown",
  });
}