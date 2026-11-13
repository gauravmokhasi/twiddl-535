/**
 * POST /api/game/guess
 *
 * Submit a guess for today's daily puzzle.
 * Requires a valid guest session cookie or authenticated user session.
 * Server-authoritative: validates all game rules, never leaks the answer.
 */

import { NextResponse, type NextRequest } from "next/server";
import { rateLimit } from "@/lib/rateLimit";
import { submitGuess } from "@/services/game/engine";
import { getGuestCredentialFromRequest, validateGuestSession } from "@/services/guest/guest";
import { getCurrentUser } from "@/services/auth/auth";
import { safeErrorResponse } from "@/lib/errors";
import { getTodayNewYorkDate } from "@/domain/puzzle";
import { createServiceSupabaseClient } from "@/lib/supabase/server";

const GUESS_LIMIT = { limit: 30, windowMs: 60 * 60 * 1000 }; // 30 per hour

export async function POST(request: NextRequest) {
  const isProd = process.env.NODE_ENV === "production";

  try {
    // Rate limit by IP
    const ip = request.headers.get("x-forwarded-for") || "unknown";
    const rl = rateLimit({ key: `guess:${ip}`, ...GUESS_LIMIT });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429 }
      );
    }

    // Resolve the session: authenticated user or guest
    const user = await getCurrentUser();
    let guestSessionId: string | null = null;

    if (user) {
      // For registered users, we'd look up their user_daily_results session
      // For now, guest-only flow; registered users use the same game session table
      // via their profile mapping (to be fully implemented in Phase 5)
      return NextResponse.json(
        { error: "Registered user game flow coming in Phase 5." },
        { status: 501 }
      );
    }

    // Guest session from cookie
    const credential = getGuestCredentialFromRequest(request.headers);
    if (!credential) {
      return NextResponse.json(
        { error: "No guest session. Create one first." },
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

    guestSessionId = session.id;

    const body = await request.json();
    const politicianId: string = body?.politician_id;

    if (!politicianId || typeof politicianId !== "string") {
      return NextResponse.json(
        { error: "Valid politician_id required." },
        { status: 400 }
      );
    }

    // Get today's puzzle to associate the game session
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

    // Ensure a guest_game_sessions row exists for this guest + puzzle
    let { data: gameSession } = await supabase
      .from("guest_game_sessions")
      .select("id")
      .eq("guest_session_id", guestSessionId)
      .eq("daily_puzzle_id", puzzle.id)
      .single();

    if (!gameSession) {
      const { data: created, error: createError } = await supabase
        .from("guest_game_sessions")
        .insert({
          guest_session_id: guestSessionId,
          daily_puzzle_id: puzzle.id,
          temporary_guesses: [],
        })
        .select()
        .single();

      if (createError || !created) {
        throw new Error("Failed to create game session.");
      }
      gameSession = created;
    }

    const result = await submitGuess({
      guestSessionId,
      politicianId,
    });

    return NextResponse.json(result);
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