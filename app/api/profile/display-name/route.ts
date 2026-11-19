/**
 * GET /api/profile/display-name — Get the current user's display name.
 * POST /api/profile/display-name — Update the current user's display name.
 * Requires an authenticated session.
 */

import { NextResponse, type NextRequest } from "next/server";
import { createServiceSupabaseClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/services/auth/auth";
import { getProfile, updateDisplayName, ensureProfile, validateDisplayName } from "@/services/profile";
import { rateLimit } from "@/lib/rateLimit";
import { safeErrorResponse } from "@/lib/errors";
import { captureEvent, PostHogEvents } from "@/services/posthog";

const LIMIT = { limit: 30, windowMs: 60 * 60 * 1000 };

export async function GET(request: NextRequest) {
  const isProd = process.env.NODE_ENV === "production";

  try {
    const ip = request.headers.get("x-forwarded-for") || "unknown";
    const rl = rateLimit({ key: `profile:get:${ip}`, ...LIMIT });
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many requests." }, { status: 429 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const supabase = createServiceSupabaseClient();
    const profile = await getProfile({ supabase, userId: user.id });

    if (!profile) {
      return NextResponse.json({ error: "Profile not found." }, { status: 404 });
    }

    return NextResponse.json({ display_name: profile.display_name });
  } catch (err) {
    return NextResponse.json(
      safeErrorResponse(err, isProd),
      { status: err instanceof Error && "statusCode" in err ? (err as { statusCode: number }).statusCode : 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const isProd = process.env.NODE_ENV === "production";

  try {
    const ip = request.headers.get("x-forwarded-for") || "unknown";
    const rl = rateLimit({ key: `profile:set:${ip}`, ...LIMIT });
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many requests." }, { status: 429 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const body = await request.json();
    const { display_name } = body;

    const validation = validateDisplayName(display_name);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.reason }, { status: 400 });
    }

    const supabase = createServiceSupabaseClient();
    await ensureProfile({ supabase, userId: user.id });
    const profile = await updateDisplayName({ supabase, userId: user.id, displayName: display_name.trim() });

    // Privacy-conscious analytics: record that a name was set (not the name itself).
    await captureEvent({
      event: PostHogEvents.PROFILE_NAME_SET,
      properties: { name_length: profile.display_name.length },
      distinctId: user.id,
    });

    return NextResponse.json({ display_name: profile.display_name });
  } catch (err) {
    return NextResponse.json(
      safeErrorResponse(err, isProd),
      { status: err instanceof Error && "statusCode" in err ? (err as { statusCode: number }).statusCode : 500 }
    );
  }
}
