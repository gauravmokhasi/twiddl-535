/**
 * Game engine — server-authoritative domain logic.
 *
 * All guess validation, limit enforcement, and result finalization happens
 * server-side. The client never sees the answer, future schedule, or
 * privileged data.
 */

import { createServiceSupabaseClient } from "@/lib/supabase/server";
import { calculateFeedback, PoliticianAttributes } from "@/domain/feedback";
import { getTodayNewYorkDate } from "@/domain/puzzle";
import { logger } from "@/lib/logging";
import { AppError } from "@/lib/errors";

const MAX_NORMAL_GUESSES = 5;
const MAX_TOTAL_GUESSES = 6;

export interface GuessSubmission {
  politician_id: string;
}

export interface GuessResult {
  feedback: ReturnType<typeof calculateFeedback>;
  guess_number: number;
  total_guesses: number;
  max_guesses: number;
  photo_clue_revealed: boolean;
  game_over: boolean;
  result: "win" | "loss" | null;
}

export interface GameCompletion {
  result: "win" | "loss";
  guess_count: number;
  used_photo_clue: boolean;
  answer: PoliticianAttributes;
  reveal_data: {
    photo_url: string | null;
    state: string;
    party: string;
    chamber: string;
    facts: Array<{ fact_text: string; source_url: string; source_type: string }>;
  };
}

/**
 * Submit a guess for the daily puzzle.
 *
 * Server-validates: session exists, politician eligible, no duplicates,
 * under 6 total guesses, photo clue sequence respected.
 *
 * Returns only the clue feedback necessary to render the current guess.
 * Never returns the answer before the game ends.
 */
export async function submitGuess({
  guestSessionId,
  politicianId,
}: {
  guestSessionId: string;
  politicianId: string;
}): Promise<GuessResult> {
  const supabase = createServiceSupabaseClient();

  const today = getTodayNewYorkDate();

  const { data: puzzle, error: puzzleError } = await supabase
    .from("daily_puzzles")
    .select(
      `puzzle_date, politician_id, puzzle_snapshots(*), politicians(id, name, state, party, chamber, gender, born_on, congressional_terms(*), eligible_roster(status, cycle_id))`
    )
    .eq("puzzle_date", today)
    .not("published_at", "is", null)
    .single();

  if (puzzleError || !puzzle) {
    logger({
      level: "error",
      message: "[game] puzzle not found for today",
      service: "twiddl535",
      date: today,
      error: puzzleError?.message ?? "unknown",
    });
    throw new AppError("No active puzzle for today.", 404, true);
  }

  // Supabase .single() may return an array depending on type inference;
  // normalize to a single object.
  const puzzleData = Array.isArray(puzzle) ? puzzle[0] : puzzle;
  const puzzleId = puzzleData.id;

  const { data: gameSession, error: sessionError } = await supabase
    .from("guest_game_sessions")
    .select("*")
    .eq("guest_session_id", guestSessionId)
    .eq("daily_puzzle_id", puzzleId)
    .single();

  if (sessionError || !gameSession) {
    throw new AppError("Game session not found. Start a new game.", 404, true);
  }

  if (gameSession.finalized) {
    throw new AppError("This game has already been finalized.", 409, true);
  }

  const temporaryGuesses: string[] = gameSession.temporary_guesses ?? [];
  if (temporaryGuesses.length >= MAX_TOTAL_GUESSES) {
    throw new AppError("Maximum guesses reached. Game is over.", 409, true);
  }

  if (temporaryGuesses.includes(politicianId)) {
    throw new AppError("You already guessed this politician.", 409, true);
  }

  const { data: politician, error: politicianError } = await supabase
    .from("politicians")
    .select(
      `id, name, state, party, chamber, gender, born_on, congressional_terms(*), eligible_roster(status, cycle_id)`
    )
    .eq("id", politicianId)
    .eq("eligible_roster.status", "eligible")
    .single();

  if (politicianError || !politician) {
    throw new AppError("Invalid politician selection.", 400, true);
  }

  const answerSnapshot = Array.isArray(puzzleData.puzzle_snapshots)
    ? puzzleData.puzzle_snapshots[0]
    : puzzleData.puzzle_snapshots;
  const answerAttributes: PoliticianAttributes = {
    id: puzzleData.politician_id,
    name: (answerSnapshot as any).name,
    state: (answerSnapshot as any).state,
    party: (answerSnapshot as any).party,
    chamber: (answerSnapshot as any).chamber,
    gender: (answerSnapshot as any).gender,
    born_on: (answerSnapshot as any).born_on ?? null,
    terms: ((answerSnapshot as any).terms_snapshot ?? []) as any[],
  };

  const guessAttributes: PoliticianAttributes = {
    id: politician.id,
    name: politician.name,
    state: politician.state,
    party: politician.party,
    chamber: politician.chamber,
    gender: politician.gender,
    born_on: politician.born_on ?? null,
    terms: (politician.congressional_terms ?? []) as any[],
  };

  const feedback = calculateFeedback(
    guessAttributes,
    answerAttributes,
    new Date(puzzleData.puzzle_date)
  );

  const newGuesses = [...temporaryGuesses, politicianId];
  const guessNumber = newGuesses.length;
  const isCorrect = politicianId === puzzleData.politician_id;

  let photoClueRevealed = gameSession.used_photo_clue ?? false;
  let gameOver = false;
  let result: "win" | "loss" | null = null;

  if (isCorrect) {
    gameOver = true;
    result = "win";
  } else if (guessNumber >= MAX_TOTAL_GUESSES) {
    gameOver = true;
    result = "loss";
  } else if (guessNumber === MAX_NORMAL_GUESSES) {
    photoClueRevealed = true;
  }

  const { error: updateError } = await supabase
    .from("guest_game_sessions")
    .update({
      temporary_guesses: newGuesses,
      used_photo_clue: photoClueRevealed,
      result: gameOver ? result : null,
      completed_at: gameOver ? new Date().toISOString() : null,
      finalized: gameOver,
    })
    .eq("id", gameSession.id);

  if (updateError) {
    logger({
      level: "error",
      message: "[game] failed to update session",
      service: "twiddl535",
      session_id: gameSession.id,
      error: updateError.message,
    });
    throw new AppError("Failed to record guess.", 500, true);
  }

  return {
    feedback,
    guess_number: guessNumber,
    total_guesses: newGuesses.length,
    max_guesses: MAX_TOTAL_GUESSES,
    photo_clue_revealed: photoClueRevealed,
    game_over: gameOver,
    result,
  };
}

/**
 * Finalize the game and write the permanent result.
 * Returns completion data including the answer and reveal data.
 */
export async function finalizeGame({
  guestSessionId,
  puzzleId,
}: {
  guestSessionId: string;
  puzzleId: string;
}): Promise<GameCompletion> {
  const supabase = createServiceSupabaseClient();

  const { data: gameSession, error: sessionError } = await supabase
    .from("guest_game_sessions")
    .select("*")
    .eq("guest_session_id", guestSessionId)
    .eq("daily_puzzle_id", puzzleId)
    .single();

  if (sessionError || !gameSession) {
    throw new AppError("Game session not found.", 404, true);
  }

  if (!gameSession.finalized) {
    throw new AppError("Game is not yet finalized.", 409, true);
  }

  const { data: existingResult } = await supabase
    .from("finalized_daily_results")
    .select("id")
    .eq("guest_session_id", guestSessionId)
    .eq("daily_puzzle_id", puzzleId)
    .single();

  if (existingResult) {
    throw new AppError("Result already finalized.", 409, true);
  }

  const { data: puzzle, error: puzzleError } = await supabase
    .from("daily_puzzles")
    .select(
      `*, puzzle_snapshots(*), politicians(id, curated_facts(filter:is_active,eq,true))`
    )
    .eq("id", puzzleId)
    .single();

  if (puzzleError || !puzzle) {
    throw new AppError("Puzzle not found.", 404, true);
  }

  // Supabase .single() may return an array depending on type inference
  const puzzleData = Array.isArray(puzzle) ? puzzle[0] : puzzle;
  const snapshot = Array.isArray(puzzleData.puzzle_snapshots)
    ? puzzleData.puzzle_snapshots[0]
    : puzzleData.puzzle_snapshots;
  const facts = (puzzleData.curated_facts ?? []).slice(0, 3).map((f: any) => ({
    fact_text: f.fact_text,
    source_url: f.source_url,
    source_type: f.source_type,
  }));

  const { error: resultError } = await supabase
    .from("finalized_daily_results")
    .insert({
      guest_session_id: guestSessionId,
      daily_puzzle_id: puzzleId,
      result: gameSession.result ?? "loss",
      guess_count: (gameSession.temporary_guesses ?? []).length,
      used_photo_clue: gameSession.used_photo_clue ?? false,
      completed_at: gameSession.completed_at,
    });

  if (resultError) {
    logger({
      level: "error",
      message: "[game] failed to write finalized result",
      service: "twiddl535",
      session_id: guestSessionId,
      error: resultError.message,
    });
    throw new AppError("Failed to finalize result.", 500, true);
  }

  const answerAttributes: PoliticianAttributes = {
    id: puzzleData.politician_id,
    name: (snapshot as any).name,
    state: (snapshot as any).state,
    party: (snapshot as any).party,
    chamber: (snapshot as any).chamber,
    gender: (snapshot as any).gender,
    born_on: (snapshot as any).born_on ?? null,
    terms: ((snapshot as any).terms_snapshot ?? []) as any[],
  };

  return {
    result: (gameSession.result ?? "loss") as "win" | "loss",
    guess_count: (gameSession.temporary_guesses ?? []).length,
    used_photo_clue: gameSession.used_photo_clue ?? false,
    answer: answerAttributes,
    reveal_data: {
      photo_url: (snapshot as any).photo_url ?? null,
      state: (snapshot as any).state,
      party: (snapshot as any).party,
      chamber: (snapshot as any).chamber,
      facts,
    },
  };
}

/**
 * Get the current game session state (without revealing the answer).
 */
export async function getGameState({
  guestSessionId,
  puzzleId,
}: {
  guestSessionId: string;
  puzzleId: string;
}) {
  const supabase = createServiceSupabaseClient();

  const { data: session, error } = await supabase
    .from("guest_game_sessions")
    .select(
      "temporary_guesses, used_photo_clue, result, finalized, completed_at"
    )
    .eq("guest_session_id", guestSessionId)
    .eq("daily_puzzle_id", puzzleId)
    .single();

  if (error || !session) {
    return {
      has_session: false,
      guesses_used: 0,
      max_guesses: MAX_TOTAL_GUESSES,
      photo_clue_used: false,
      game_over: false,
    };
  }

  const guesses = session.temporary_guesses ?? [];
  return {
    has_session: true,
    guesses_used: guesses.length,
    max_guesses: MAX_TOTAL_GUESSES,
    photo_clue_used: session.used_photo_clue ?? false,
    game_over: session.finalized ?? false,
    result: session.result,
  };
}

export { MAX_NORMAL_GUESSES, MAX_TOTAL_GUESSES };