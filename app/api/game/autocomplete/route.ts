/**
 * GET /api/game/autocomplete?q=...
 *
 * Server-searched politician autocomplete for the guess input.
 * - No results when query is empty
 * - Results after first character
 * - Max 8 results
 * - Names only, except state + chamber for exact name collisions
 * - No photos, party, age, gender, or other clues
 * - Excludes already-guessed politicians
 * - Debounce handled client-side
 */

import { NextResponse, type NextRequest } from "next/server";
import { rateLimit } from "@/lib/rateLimit";
import { getGuestCredentialFromRequest, validateGuestSession } from "@/services/guest/guest";
import { safeErrorResponse } from "@/lib/errors";
import { createServiceSupabaseClient } from "@/lib/supabase/server";

const AUTOCOMPLETE_LIMIT = { limit: 60, windowMs: 60 * 1000 }; // 60 per minute
const MAX_RESULTS = 8;

export async function GET(request: NextRequest) {
  const isProd = process.env.NODE_ENV === "production";

  try {
    // Rate limit by IP
    const ip = request.headers.get("x-forwarded-for") || "unknown";
    const rl = rateLimit({ key: `autocomplete:${ip}`, ...AUTOCOMPLETE_LIMIT });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429 }
      );
    }

    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim() || "";

    // Never show results when input is empty
    if (!q) {
      return NextResponse.json({ results: [] });
    }

    // Resolve guest session for excluding already-guessed politicians
    let excludedIds: string[] = [];
    const credential = getGuestCredentialFromRequest(request.headers);
    if (credential) {
      const session = await validateGuestSession(credential);
      if (session) {
        const supabase = createServiceSupabaseClient();
        const today = new Date().toISOString().split("T")[0];

        const { data: puzzle } = await supabase
          .from("daily_puzzles")
          .select("id")
          .eq("puzzle_date", today)
          .eq("published_at", true)
          .single();

        if (puzzle) {
          const { data: gameSession } = await supabase
            .from("guest_game_sessions")
            .select("temporary_guesses")
            .eq("guest_session_id", session.id)
            .eq("daily_puzzle_id", puzzle.id)
            .single();

          if (gameSession?.temporary_guesses) {
            excludedIds = gameSession.temporary_guesses;
          }
        }
      }
    }

    // Search politicians by name (server-side, limited)
    const supabase = createServiceSupabaseClient();

    // Use ILIKE for case-insensitive partial match
    const { data: politicians, error } = await supabase
      .from("politicians")
      .select("id, name, state, chamber, bio_guide_id")
      .ilike("name", `%${q}%`)
      .eq("eligible_roster.status", "eligible") // join via eligible_roster
      .limit(50); // fetch more than needed to filter excluded + dedupe

    if (error) {
      throw error;
    }

    // Filter out already-guessed politicians
    const filtered = (politicians ?? []).filter(
      (p: any) => !excludedIds.includes(p.id)
    );

    // Determine if there are exact name collisions (case-insensitive)
    const nameGroups = new Map<string, any[]>();
    for (const p of filtered) {
      const key = p.name.toLowerCase();
      if (!nameGroups.has(key)) nameGroups.set(key, []);
      nameGroups.get(key)!.push(p);
    }

    const collisionKeys = new Set(
      Array.from(nameGroups.entries())
        .filter(([, ps]) => ps.length > 1)
        .map(([key]) => key)
    );

    // Build results: max 8
    const results: Array<{
      id: string;
      name: string;
      state?: string;
      chamber?: string;
    }> = [];

    for (const p of filtered) {
      if (results.length >= MAX_RESULTS) break;

      const key = p.name.toLowerCase();
      const isCollision = collisionKeys.has(key);

      results.push({
        id: p.id,
        name: p.name,
        ...(isCollision ? { state: p.state, chamber: p.chamber } : {}),
      });
    }

    return NextResponse.json({ results });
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