/**
 * POST /api/game/finalize
 *
 * Finalize the current game and return the answer + reveal data.
 * Only returns answer data after the game is over (finalized).
 */

import { NextResponse, type NextRequest } from "next/server";
import { finalizeGame } from "@/services/game/engine";
import { getGuestCredentialFromRequest, validateGuestSession } from "@/services/guest/guest";
import { getTodayNewYorkDate } from "@/domain/puzzle";
import { safeErrorResponse } from "@/lib/errors";
import { createServiceSupabaseClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const isProd = process.env.NODE_ENV === "production";

  try {
    const credential = getGuestCredentialFromRequest(request.headers);
    if (!credential) {
      return NextResponse.json(
        { error: "No guest session." },
        { status: 401 }
      );
    }

    const session = await validateGuestSession(credential);
    if (!session) {
      return NextResponse.json(
        { error: "Invalid or expired guest session." },
        { status: 401 }
      );
    }

    // Get today's puzzle
    const today = getTodayNewYorkDate();
    const supabase = createServiceSupabaseClient();

    const { data: puzzle } = await supabase
      .from("daily_puzzles")
      .select("id")
      .eq("puzzle_date", today)
      .not("published_at", "is", null)
      .single();

    if (!puzzle) {
      return NextResponse.json(
        { error: "No active puzzle for today." },
        { status: 404 }
      );
    }

    const completion = await finalizeGame({
      guestSessionId: session.id,
      puzzleId: puzzle.id,
    });

    return NextResponse.json(completion);
  } catch (err) {
    return NextResponse.json(
      safeErrorResponse(err, isProd),
      {
        status:
          err instanceof Error && "statusCode" in err
            ? (err as { statusCode: number }).statusCode
            : 500,
      }
    );
  }
}