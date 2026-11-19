/**
 * GET /api/streaks — Get the current user's streak metrics.
 * Requires an authenticated session.
 */

import { NextResponse, type NextRequest } from "next/server";
import { createServiceSupabaseClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/services/auth/auth";
import { getStreakInfo } from "@/services/streaks";
import { rateLimit } from "@/lib/rateLimit";
import { safeErrorResponse } from "@/lib/errors";

const LIMIT = { limit: 30, windowMs: 60 * 60 * 1000 };

export async function GET(request: NextRequest) {
  const isProd = process.env.NODE_ENV === "production";

  try {
    const ip = request.headers.get("x-forwarded-for") || "unknown";
    const rl = rateLimit({ key: `streaks:get:${ip}`, ...LIMIT });
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many requests." }, { status: 429 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const supabase = createServiceSupabaseClient();
    const streakInfo = await getStreakInfo({ supabase, userId: user.id });

    return NextResponse.json(streakInfo);
  } catch (err) {
    return NextResponse.json(
      safeErrorResponse(err, isProd),
      { status: err instanceof Error && "statusCode" in err ? (err as { statusCode: number }).statusCode : 500 }
    );
  }
}
