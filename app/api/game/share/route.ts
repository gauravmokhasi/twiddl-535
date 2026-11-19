/**
 * POST /api/game/share — Generate a share payload for a completed game.
 * Returns puzzle number, result, guesses used, spoiler-free color pattern,
 * and game URL. Never includes the answer, politician name, or photograph.
 * Requires an authenticated session or valid guest session.
 */

import { NextResponse, type NextRequest } from "next/server";
import { createServiceSupabaseClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/services/auth/auth";
import { getGuestCredentialFromRequest, validateGuestSession } from "@/services/guest/guest";
import { rateLimit } from "@/lib/rateLimit";
import { safeErrorResponse } from "@/lib/errors";

const LIMIT = { limit: 30, windowMs: 60 * 60 * 1000 };

export async function POST(request: NextRequest) {
  const isProd = process.env.NODE_ENV === "production";

  try {
    const ip = request.headers.get("x-forwarded-for") || "unknown";
    const rl = rateLimit({ key: `game:share:${ip}`, ...LIMIT });
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many requests." }, { status: 429 });
    }

    const user = await getCurrentUser();
    let guestSessionId: string | null = null;

    if (!user) {
      // Guest session required for unauthenticated sharing.
      const credential = getGuestCredentialFromRequest(request.headers);
      if (!credential) {
        return NextResponse.json({ error: "No session." }, { status: 401 });
      }
      const session = await validateGuestSession(credential);
      if (!session) {
        return NextResponse.json({ error: "Invalid or expired guest session." }, { status: 401 });
      }
      guestSessionId = session.id;
    }

    const body = await request.json();
    const { puzzle_number, result, guesses_used, color_pattern, game_url } = body;

    if (!puzzle_number || !result || guesses_used === undefined || !color_pattern || !game_url) {
      return NextResponse.json({ error: "Missing required share fields." }, { status: 400 });
    }

    if (result !== "win" && result !== "loss") {
      return NextResponse.json({ error: "Invalid result." }, { status: 400 });
    }

    // Validate color pattern only contains allowed colors (no answer leakage).
    const allowedColors = new Set(["green", "orange", "red", "gray"]);
    const patternParts = color_pattern.split(".");
    for (const part of patternParts) {
      if (!allowedColors.has(part.toLowerCase())) {
        return NextResponse.json({ error: "Invalid color pattern." }, { status: 400 });
      }
    }

    // Build the share payload — spoiler-free, no answer or name.
    const shareText = result === "win"
      ? `Twiddl535 #${puzzle_number} — Solved in ${guesses_used} guess${guesses_used === 1 ? "" : "es"} ${color_pattern}`
      : `Twiddl535 #${puzzle_number} — Not solved in ${guesses_used} guess${guesses_used === 1 ? "" : "es"} ${color_pattern}`;

    const payload = {
      title: "Twiddl535 — Daily Congress Guess",
      text: shareText,
      url: game_url,
    };

    return NextResponse.json({ payload });
  } catch (err) {
    return NextResponse.json(
      safeErrorResponse(err, isProd),
      { status: err instanceof Error && "statusCode" in err ? (err as { statusCode: number }).statusCode : 500 }
    );
  }
}
