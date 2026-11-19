/**
 * History service — server-only.
 *
 * Manages registered-user daily and archive game history.
 * Archive play never affects daily streaks.
 * All history is server-authoritative; client-supplied results are never trusted.
 */

import { createServiceSupabaseClient } from "@/lib/supabase/server";
import { logger } from "@/lib/logging";
import { AppError } from "@/lib/errors";
import { getTodayNewYorkDate } from "@/domain/puzzle";

export interface DailyHistoryEntry {
  puzzle_date: string;
  result: "win" | "loss";
  guess_count: number;
  used_photo_clue: boolean;
  completed_at: string;
}

export interface ArchiveHistoryEntry {
  puzzle_date: string;
  result: "win" | "loss";
  guess_count: number;
  used_photo_clue: boolean;
  completed_at: string;
}

/**
 * Get the current user's daily game history.
 */
export async function getDailyHistory({
  supabase,
  userId,
}: {
  supabase: ReturnType<typeof createServiceSupabaseClient>;
  userId: string;
}): Promise<DailyHistoryEntry[]> {
  const { data, error } = await supabase
    .from("user_daily_results")
    .select("puzzle_date, result, guess_count, used_photo_clue, completed_at")
    .eq("user_id", userId)
    .order("puzzle_date", { ascending: false });

  if (error) {
    throw new AppError("Failed to load daily history.", 500, true);
  }

  return (data ?? []).map((r: any) => ({
    puzzle_date: r.puzzle_date,
    result: r.result,
    guess_count: r.guess_count,
    used_photo_clue: r.used_photo_clue ?? false,
    completed_at: r.completed_at,
  }));
}

/**
 * Get the current user's archive game history.
 * Archive results are stored separately and never affect streaks.
 */
export async function getArchiveHistory({
  supabase,
  userId,
}: {
  supabase: ReturnType<typeof createServiceSupabaseClient>;
  userId: string;
}): Promise<ArchiveHistoryEntry[]> {
  const { data, error } = await supabase
    .from("user_archive_results")
    .select("puzzle_date, result, guess_count, completed_at")
    .eq("user_id", userId)
    .order("puzzle_date", { ascending: false });

  if (error) {
    throw new AppError("Failed to load archive history.", 500, true);
  }

  return (data ?? []).map((r: any) => ({
    puzzle_date: r.puzzle_date,
    result: r.result,
    guess_count: r.guess_count,
    used_photo_clue: false,
    completed_at: r.completed_at,
  }));
}

/**
 * Record an archive puzzle result.
 * Archive play never affects daily streaks — this writes only to
 * user_archive_results, not user_daily_results or user_streaks.
 */
export async function recordArchiveResult({
  supabase,
  userId,
  puzzleDate,
  result,
  guessCount,
  completedAt,
}: {
  supabase: ReturnType<typeof createServiceSupabaseClient>;
  userId: string;
  puzzleDate: string;
  result: "win" | "loss";
  guessCount: number;
  completedAt: string;
}): Promise<void> {
  const { error } = await supabase
    .from("user_archive_results")
    .insert({
      user_id: userId,
      puzzle_date: puzzleDate,
      result,
      guess_count: guessCount,
      completed_at: completedAt,
    });

  if (error) {
    logger({
      level: "error",
      message: "[history] failed to record archive result",
      service: "twiddl535",
      user_id: userId,
      puzzle_date: puzzleDate,
      error: error.message,
    });
    throw new AppError("Failed to record archive result.", 500, true);
  }

  logger({
    level: "info",
    message: "[history] archive result recorded",
    service: "twiddl535",
    user_id: userId,
    puzzle_date: puzzleDate,
    result,
    guess_count: guessCount,
  });
}

/**
 * Get today's date in America/New_York (used to determine if today's
 * daily puzzle has already been played by this user).
 */
export async function hasPlayedToday({
  supabase,
  userId,
}: {
  supabase: ReturnType<typeof createServiceSupabaseClient>;
  userId: string;
}): Promise<{ played: boolean; result: "win" | "loss" | null }> {
  const todayNy = getTodayNewYorkDate();

  const { data, error } = await supabase
    .from("user_daily_results")
    .select("result")
    .eq("user_id", userId)
    .eq("puzzle_date", todayNy)
    .single();

  if (error || !data) {
    return { played: false, result: null };
  }

  return { played: true, result: data.result };
}
