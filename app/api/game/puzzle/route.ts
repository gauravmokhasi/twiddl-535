/**
 * GET /api/game/puzzle
 *
 * Get today's daily puzzle info (without revealing the answer).
 * Returns puzzle metadata: puzzle date, whether a puzzle exists,
 * and the current game session state for the caller.
 * Never returns the politician answer, future schedule, or privileged data.
 */

import { NextResponse, type NextRequest } from "next/server";
import { getTodayNewYorkDate } from "@/domain/puzzle";
import { getGuestCredentialFromRequest, validateGuestSession } from "@/services/guest/guest";
import { getGameState } from "@/services/game/engine";
import { createServiceSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  try {
    const today = getTodayNewYorkDate();

    const supabase = createServiceSupabaseClient();

    // Get today's published puzzle (no answer details)
    const { data: puzzle, error } = await supabase
      .from("daily_puzzles")
      .select("id, puzzle_date, published_at")
      .eq("puzzle_date", today)
      .not("published_at", "is", null)
      .single();

    if (error || !puzzle) {
      return NextResponse.json({
        has_puzzle: false,
        puzzle_date: today,
        message: "No puzzle published for today.",
      });
    }

    // Get guest session state if available
    let gameState: any = {
      has_session: false,
      guesses_used: 0,
      max_guesses: 6,
      photo_clue_used: false,
      game_over: false,
    };

    const credential = getGuestCredentialFromRequest(request.headers);
    if (credential) {
      const session = await validateGuestSession(credential);
      if (session) {
        gameState = await getGameState({
          guestSessionId: session.id,
          puzzleId: puzzle.id,
        });
      }
    }

    return NextResponse.json({
      has_puzzle: true,
      puzzle_date: today,
      puzzle_id: puzzle.id,
      published_at: puzzle.published_at,
      game_state: gameState,
    });
  } catch (err) {
    const isProd = process.env.NODE_ENV === "production";
    return NextResponse.json(
      { error: isProd ? "Internal server error" : (err as Error).message },
      { status: 500 }
    );
  }
}