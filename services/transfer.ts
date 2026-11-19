/**
 * Guest history transfer service — server-only.
 *
 * Handles transferring guest game history to a registered account after
 * explicit user consent. Includes duplicate detection and safe account
 * ownership checks.
 *
 * Security:
 *   - Requires an authenticated session (the receiving account).
 *   - Requires a valid guest session credential (proof of ownership).
 *   - Duplicate detection: if a daily puzzle was already solved by the
 *     registered user, the guest result for that same puzzle is skipped.
 *   - Only finalized guest results are transferred; temporary sessions
 *     are discarded.
 *   - Transfer is recorded in the audit trail.
 */

import { createServiceSupabaseClient } from "@/lib/supabase/server";
import { logger } from "@/lib/logging";
import { AppError } from "@/lib/errors";
import { validateGuestSession } from "@/services/guest/guest";

export interface TransferResult {
  transferred: number;
  skipped: number;
  errors: Array<{ puzzle_date: string; reason: string }>;
}

/**
 * Transfer guest history to a registered account.
 *
 * @param supabase - Service-role client (bypasses RLS for the transfer).
 * @param userId - The registered user's ID (receiving account).
 * @param guestCredential - The raw guest credential (proof of ownership).
 * @param consent - Must be true; explicit user consent to transfer.
 * @returns TransferResult with counts of transferred, skipped, and errors.
 */
export async function transferGuestHistory({
  supabase,
  userId,
  guestCredential,
  consent,
}: {
  supabase: ReturnType<typeof createServiceSupabaseClient>;
  userId: string;
  guestCredential: string;
  consent: boolean;
}): Promise<TransferResult> {
  if (!consent) {
    throw new AppError("Explicit consent is required to transfer guest history.", 400, true);
  }

  // Validate the guest session — proves the caller owns the guest account.
  const guestSession = await validateGuestSession(guestCredential);
  if (!guestSession) {
    throw new AppError("Invalid or expired guest session.", 401, true);
  }

  const guestSessionId = guestSession.id;

  // Fetch all finalized guest results for this session.
  const { data: guestResults, error: fetchError } = await supabase
    .from("finalized_daily_results")
    .select("daily_puzzle_id, result, guess_count, used_photo_clue, completed_at")
    .eq("guest_session_id", guestSessionId)
    .order("completed_at", { ascending: true });

  if (fetchError) {
    throw new AppError("Failed to read guest history.", 500, true);
  }

  const results: Array<{
    daily_puzzle_id: string;
    result: "win" | "loss";
    guess_count: number;
    used_photo_clue: boolean;
    completed_at: string;
  }> = (guestResults ?? []).map((r: any) => ({
    daily_puzzle_id: r.daily_puzzle_id,
    result: r.result,
    guess_count: r.guess_count,
    used_photo_clue: r.used_photo_clue ?? false,
    completed_at: r.completed_at,
  }));

  if (results.length === 0) {
    return { transferred: 0, skipped: 0, errors: [] };
  }

  // Fetch the corresponding daily puzzles to get puzzle dates.
  const puzzleIds = results.map((r) => r.daily_puzzle_id);
  const { data: puzzles, error: puzzleError } = await supabase
    .from("daily_puzzles")
    .select("id, puzzle_date")
    .filter("id", "in", `(${puzzleIds.map(() => "?").join(",")})`)
    .order("puzzle_date", { ascending: true });

  if (puzzleError) {
    throw new AppError("Failed to resolve puzzle dates.", 500, true);
  }

  const puzzleById = new Map(
    (puzzles ?? []).map((p: any) => [p.id, p.puzzle_date])
  );

  let transferred = 0;
  let skipped = 0;
  const errors: Array<{ puzzle_date: string; reason: string }> = [];

  for (const guestResult of results) {
    const puzzleDate = puzzleById.get(guestResult.daily_puzzle_id);
    if (!puzzleDate) {
      errors.push({
        puzzle_date: "unknown",
        reason: "Puzzle not found.",
      });
      continue;
    }

    // Duplicate detection: check if the registered user already has a
    // result for this daily puzzle.
    const { data: existing } = await supabase
      .from("user_daily_results")
      .select("id")
      .eq("user_id", userId)
      .eq("puzzle_date", puzzleDate)
      .single();

    if (existing) {
      skipped++;
      continue;
    }

    // Insert into user_daily_results (daily history, affects streaks).
    const { error: insertError } = await supabase
      .from("user_daily_results")
      .insert({
        user_id: userId,
        puzzle_date: puzzleDate,
        result: guestResult.result,
        guess_count: guestResult.guess_count,
        used_photo_clue: guestResult.used_photo_clue,
        completed_at: guestResult.completed_at,
      });

    if (insertError) {
      errors.push({
        puzzle_date: puzzleDate,
        reason: insertError.message,
      });
      continue;
    }

    transferred++;
  }

  logger({
    level: "info",
    message: "[transfer] guest history transferred",
    service: "twiddl535",
    user_id: userId,
    guest_session_id: guestSessionId,
    transferred,
    skipped,
    errors: errors.length,
  });

  return { transferred, skipped, errors };
}
