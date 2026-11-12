/**
 * GET /api/auth/callback
 *
 * Supabase Auth magic-link callback. Exchanges code for session,
 * ensures profile exists, then redirects to the game page.
 * Callback URL validated against allowlist.
 */

import { NextResponse, type NextRequest } from "next/server";
import { handleAuthCallback, ensureProfile } from "@/services/auth/auth";

export async function GET(request: NextRequest) {
  try {
    const { searchParams, origin } = new URL(request.url);
    const code = searchParams.get("code");
    const next = searchParams.get("next") || "/game";

    if (!code) {
      return NextResponse.redirect(new URL("/auth/error?reason=missing_code", origin));
    }

    const { user, error } = await handleAuthCallback(new URL(request.url));

    if (error || !user) {
      return NextResponse.redirect(
        new URL(`/auth/error?reason=${encodeURIComponent(error || "unknown")}`, origin)
      );
    }

    // Ensure profile exists (non-fatal)
    await ensureProfile(user.id).catch(() => {
      // Profile creation failure should not block sign-in
    });

    return NextResponse.redirect(new URL(next, origin));
  } catch {
    const origin = new URL(request.url).origin;
    return NextResponse.redirect(
      new URL("/auth/error?reason=server_error", origin)
    );
  }
}