/**
 * Streak service — server-only.
 *
 * Calculates and updates daily streak metrics. All calculations are
 * server-authoritative; the client never supplies streak values.
 *
 * Streak rules:
 *   - A daily streak increases only when the daily puzzle is solved
 *     (including a correct sixth guess).
 *   - Missing or failing a daily puzzle resets the streak to 0.
 *   - Archive play never affects daily streaks.
 *   - Streak is calculated per user, per day (America/New_York date).
 */

import { createServiceSupabaseClient } from "@/lib/supabase/server";
import { logger } from "@/lib/logging";
import { AppError } from "@/lib/errors";
import { getTodayNewYorkDate } from "@/domain/puzzle";

export interface StreakInfo {
  current_streak: number;
  longest_streak: number;
  last_solved_date: string | null;
  total_solved: number;
  total_played: number;
  success_rate: number;
}

export interface DailyResult {
  puzzle_date: string;
  result: "win" | "loss";
  guess_count: number;
  used_photo_clue: boolean;
  completed_at: string;
}

/**
 * Calculate streak metrics for a user based on their daily results.
 */
export function calculateStreakMetrics(
  results: DailyResult[],
  todayNy: string
): StreakInfo {
  const totalSolved = results.filter((r) => r.result === "win").length;
  const totalPlayed = results.length;
  const successRate =
    totalPlayed === 0 ? 0 : Math.round((totalSolved / totalPlayed) * 100);

  if (totalPlayed === 0) {
    return {
      current_streak: 0,
      longest_streak: 0,
      last_solved_date: null,
      total_solved: 0,
      total_played: 0,
      success_rate: 0,
    };
  }

  const sorted = [...results].sort(
    (a, b) => a.puzzle_date.localeCompare(b.puzzle_date)
  );

  const todayResult = sorted.find((r) => r.puzzle_date === todayNy);
  let currentStreak = 0;
  let lastSolvedDate: string | null = null;

  if (todayResult && todayResult.result === "win") {
    currentStreak = 1;
    lastSolvedDate = todayNy;
    for (let i = sorted.length - 2; i >= 0; i--) {
      const prev = sorted[i];
      if (isConsecutiveDay(prev.puzzle_date, lastSolvedDate!)) {
        if (prev.result === "win") {
          currentStreak++;
          lastSolvedDate = prev.puzzle_date;
        } else {
          break;
        }
      } else {
        break;
      }
    }
  } else {
    currentStreak = 0;
    const lastWin = [...sorted].reverse().find((r) => r.result === "win");
    lastSolvedDate = lastWin ? lastWin.puzzle_date : null;
  }

  // Longest streak: maximum consecutive wins across all time.
  let maxStreak = 0;
  let run = 0;
  let prevDate: string | null = null;

  for (const r of sorted) {
    if (r.result === "win") {
      if (prevDate && isConsecutiveDay(prevDate, r.puzzle_date)) {
        run++;
      } else {
        run = 1;
      }
      if (run > maxStreak) maxStreak = run;
    } else {
      run = 0;
    }
    prevDate = r.puzzle_date;
  }

  return {
    current_streak: currentStreak,
    longest_streak: maxStreak,
    last_solved_date: lastSolvedDate,
    total_solved: totalSolved,
    total_played: totalPlayed,
    success_rate: successRate,
  };
}

/**
 * Check if two date strings (YYYY-MM-DD) are consecutive calendar days.
 */
function isConsecutiveDay(earlier: string, later: string): boolean {
  const d1 = new Date(earlier + "T00:00:00");
  const d2 = new Date(later + "T00:00:00");
  const diff = d2.getTime() - d1.getTime();
  return diff === 24 * 60 * 60 * 1000;
}

/**
 * Get streak info for a user.
 */
export async function getStreakInfo({
  supabase,
  userId,
}: {
  supabase: ReturnType<typeof createServiceSupabaseClient>;
  userId: string;
}): Promise<StreakInfo> {
  const todayNy = getTodayNewYorkDate();

  const { data: results, error } = await supabase
    .from("user_daily_results")
    .select("puzzle_date, result, guess_count, used_photo_clue, completed_at")
    .eq("user_id", userId)
    .order("puzzle_date", { ascending: true });

  if (error) {
    throw new AppError("Failed to load streak info.", 500, true);
  }

  const dailyResults: DailyResult[] = (results ?? []).map((r: any) => ({
    puzzle_date: r.puzzle_date,
    result: r.result,
    guess_count: r.guess_count,
    used_photo_clue: r.used_photo_clue ?? false,
    completed_at: r.completed_at,
  }));

  return calculateStreakMetrics(dailyResults, todayNy);
}

/**
 * Record that a daily puzzle was solved and update the streak.
 * Called server-side after a game is finalized.
 *
 * Returns updated StreakInfo.
 */
export async function recordDailySolved({
  supabase,
  userId,
  puzzleDate,
  result,
  guessCount,
  usedPhotoClue,
  completedAt,
}: {
  supabase: ReturnType<typeof createServiceSupabaseClient>;
  userId: string;
  puzzleDate: string;
  result: "win" | "loss";
  guessCount: number;
  usedPhotoClue: boolean;
  completedAt: string;
}): Promise<StreakInfo> {
  const { error: upsertError } = await supabase
    .from("user_daily_results")
    .upsert(
      {
        user_id: userId,
        puzzle_date: puzzleDate,
        result,
        guess_count: guessCount,
        used_photo_clue: usedPhotoClue,
        completed_at: completedAt,
      },
      { onConflict: "user_id, puzzle_date" }
    );

  if (upsertError) {
    logger({
      level: "error",
      message: "[streaks] failed to record daily result",
      service: "twiddl535",
      user_id: userId,
      puzzle_date: puzzleDate,
      error: upsertError.message,
    });
    throw new AppError("Failed to record daily result.", 500, true);
  }

  logger({
    level: "info",
    message: "[streaks] daily result recorded",
    service: "twiddl535",
    user_id: userId,
    puzzle_date: puzzleDate,
    result,
    guess_count: guessCount,
  });

  return getStreakInfo({ supabase, userId });
}

