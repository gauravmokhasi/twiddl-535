/**
 * POST /api/game/archive — Record an archive puzzle result.
 * Archive play never affects daily streaks — writes only to user_archive_results.
 * Requires an authenticated session.
 */

import { NextResponse, type NextRequest } from "next/server";
import { createServiceSupabaseClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/services/auth/auth";
import { recordArchiveResult } from "@/services/history";
import { rateLimit } from "@/lib/rateLimit";
import { safeErrorResponse } from "@/lib/errors";
import { captureEvent, PostHogEvents } from "@/services/posthog";

const LIMIT = { limit: 30, windowMs: 60 * 60 * 1000 };

export async function POST(request: NextRequest) {
  const isProd = process.env.NODE_ENV === "production";

  try {
    const ip = request.headers.get("x-forwarded-for") || "unknown";
    const rl = rateLimit({ key: `game:archive:${ip}`, ...LIMIT });
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many requests." }, { status: 429 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const body = await request.json();
    const { puzzle_date, result, guess_count, completed_at } = body;

    if (!puzzle_date || !result || !guess_count || !completed_at) {
      return NextResponse.json({ error: "Missing required fields." }, { status: 400 });
    }

    if (result !== "win" && result !== "loss") {
      return NextResponse.json({ error: "Invalid result." }, { status: 400 });
    }

    const guessCount = Number(guess_count);
    if (!Number.isInteger(guessCount) || guessCount < 1 || guessCount > 6) {
      return NextResponse.json({ error: "Invalid guess count." }, { status: 400 });
    }

    const supabase = createServiceSupabaseClient();
    await recordArchiveResult({
      supabase,
      userId: user.id,
      puzzleDate: puzzle_date,
      result,
      guessCount,
      completedAt: completed_at,
    });

    // Privacy-conscious analytics: archive play (no result details).
    await captureEvent({
      event: PostHogEvents.GAME_ARCHIVE_PLAYED,
      properties: { puzzle_date },
      distinctId: user.id,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      safeErrorResponse(err, isProd),
      { status: err instanceof Error && "statusCode" in err ? (err as { statusCode: number }).statusCode : 500 }
    );
  }
}
