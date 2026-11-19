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

    const body = await request.json();
    const politicianId: string = body?.politician_id;

    if (!politicianId || typeof politicianId !== "string") {
      return NextResponse.json(
        { error: "Valid politician_id required." },
        { status: 400 }
      );
    }

    const today = getTodayNewYorkDate();
    const supabase = createServiceSupabaseClient();

    // Get today's puzzle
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

    if (user) {
      // Registered user flow
      // Ensure a user_daily_results row exists for today's puzzle
      let { data: gameSession } = await supabase
        .from("user_daily_results")
        .select("id")
        .eq("user_id", user.id)
        .eq("puzzle_date", today)
        .single();

      if (!gameSession) {
        const { data: created, error: createError } = await supabase
          .from("user_daily_results")
          .insert({
            user_id: user.id,
            puzzle_date: today,
            temporary_guesses: [],
            finalized: false,
          })
          .select()
          .single();

        if (createError || !created) {
          throw new Error("Failed to create game session.");
        }
        gameSession = created;
      }

      const result = await submitGuess({
        userId: user.id,
        politicianId,
      });

      return NextResponse.json(result);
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

    // Ensure a guest_game_sessions row exists for this guest + puzzle
    let { data: gameSession } = await supabase
      .from("guest_game_sessions")
      .select("id")
      .eq("guest_session_id", session.id)
      .eq("daily_puzzle_id", puzzle.id)
      .single();

    if (!gameSession) {
      const { data: created, error: createError } = await supabase
        .from("guest_game_sessions")
        .insert({
          guest_session_id: session.id,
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
      guestSessionId: session.id,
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
