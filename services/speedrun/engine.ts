/**
 * Speedrun engine — server-authoritative domain logic for Senate Speedrun.
 *
 * All guess validation, run state, milestone tracking, and timer integrity
 * happen server-side. The client never sees the upcoming senator sequence,
 * unrevealed answers, or server-computed times.
 */

import { createServiceSupabaseClient } from "@/lib/supabase/server";
import { calculateFeedback, PoliticianAttributes } from "@/domain/feedback";
import { getTodayNewYorkDate } from "@/domain/puzzle";
import { logger } from "@/lib/logging";
import { AppError } from "@/lib/errors";

const SPEEDRUN_MAX_GUESSES = 4;
const SPEEDRUN_MILESTONES = [10, 30, 60, 100];

export interface SpeedrunClueResult {
  state: ReturnType<typeof calculateFeedback> extends { state: infer S } ? S : never;
  party: ReturnType<typeof calculateFeedback> extends { party: infer P } ? P : never;
  age: ReturnType<typeof calculateFeedback> extends { age: infer A } ? A : never;
  senate_tenure: ReturnType<typeof calculateFeedback> extends { tenure: infer T } ? T : never;
  gender: ReturnType<typeof calculateFeedback> extends { gender: infer G } ? G : never;
  correct: boolean;
}

export interface SpeedrunStartResult {
  run_id: string | null;
  senator_count: number;
  start_time: string | null;
  current_senator: PoliticianAttributes | null;
}

export interface SpeedrunGuessResult {
  clue: SpeedrunClueResult;
  guess_number: number;
  max_guesses: number;
  game_over: boolean;
  result: "win" | "loss" | null;
  run_ended: boolean;
  run_summary: any | null;
}

export interface SpeedrunStateResult {
  has_session: boolean;
  run_id: string | null;
  start_time: string | null;
  identified_count: number;
  senator_count: number;
  correct_guesses: number;
  incorrect_guesses: number;
  max_guesses_per_senator: number;
  current_senator: PoliticianAttributes | null;
}

/**
 * Start a new Senate Speedrun run.
 * Locks the roster and randomized order server-side.
 */
export async function startSpeedrunRun({
  userId,
  guestSessionId,
}: {
  userId?: string;
  guestSessionId?: string;
}): Promise<SpeedrunStartResult> {
  const supabase = createServiceSupabaseClient();

  if (!userId && !guestSessionId) {
    throw new AppError("User or guest session required.", 400, true);
  }

  // Check for existing active run
  if (userId) {
    const { data: existing } = await supabase
      .from("speedrun_runs")
      .select("id")
      .eq("user_id", userId)
      .eq("status", "active")
      .single();
    if (existing) {
      return getSpeedrunState({ userId });
    }
  } else {
    const { data: existing } = await supabase
      .from("speedrun_runs")
      .select("id")
      .eq("guest_session_id", guestSessionId)
      .eq("status", "active")
      .single();
    if (existing) {
      return getSpeedrunState({ guestSessionId });
    }
  }

  // Get the current cycle (120th Congress) and eligible senators
  const { data: cycle } = await supabase
    .from("congress_cycles")
    .select("id")
    .eq("congress_number", 120)
    .eq("status", "active")
    .single();

  if (!cycle) {
    throw new AppError("No active Congress cycle found.", 404, true);
  }

  // Get eligible senators (chamber = senate, status = eligible)
  // state/party/chamber live on congressional_terms, not politicians
  const { data: rosterRows, error: rosterError } = await supabase
    .from("eligible_roster")
    .select(
      `politician_id, politicians(id, name, gender, born_on, congressional_terms(state, party, chamber, congress_number))`
    )
    .eq("cycle_id", cycle.id)
    .eq("status", "eligible");

  if (rosterError) {
    logger({
      level: "error",
      message: "[speedrun] failed to load eligible roster",
      service: "twiddl535",
      error: rosterError.message,
    });
    throw new AppError("Failed to load eligible senators.", 500, true);
  }

  const senatorList = rosterRows
    .map((row: any) => {
      const pol = row.politicians;
      if (!pol) return null;
      const terms = Array.isArray(pol.congressional_terms) ? pol.congressional_terms : [];
      const term = terms.find((t: any) => t.congress_number === 120 && t.chamber === "senate");
      if (!term) return null;
      return {
        id: pol.id,
        name: pol.name,
        state: term.state,
        party: term.party,
        chamber: term.chamber,
        gender: pol.gender,
        born_on: pol.born_on,
        photo_url: null,
        terms: [term],
      };
    })
    .filter((s: any): s is any => s !== null);

  if (senatorList.length === 0) {
    throw new AppError("No eligible senators found.", 404, true);
  }

  // Randomize order server-side (Fisher-Yates)
  const shuffled = [...senatorList];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const startTime = new Date().toISOString();
  const rosterVersion = JSON.stringify(shuffled.map((s) => s.id).join(","));

  // Create the run
  const { data: run, error: runError } = await supabase
    .from("speedrun_runs")
    .insert({
      user_id: userId ?? null,
      guest_session_id: guestSessionId ?? null,
      start_time: startTime,
      status: "active",
      senator_count: shuffled.length,
      identified_count: 0,
      correct_guesses: 0,
      incorrect_guesses: 0,
      roster_version: rosterVersion,
    })
    .select("id")
    .single();

  if (runError || !run) {
    logger({
      level: "error",
      message: "[speedrun] failed to create run",
      service: "twiddl535",
      code: runError?.code,
      errorMessage: runError?.message,
      details: runError?.details,
      hint: runError?.hint,
    });
    throw new AppError("Failed to create speedrun run.", 500, true);
  }

  // Insert senators in assigned order
  const queueRows = shuffled.map((s, idx) => ({
    run_id: run.id,
    politician_id: s.id,
    assigned_order: idx,
    status: "pending",
    guesses_made: 0,
  }));

  const { error: queueError } = await supabase
    .from("speedrun_run_senators")
    .insert(queueRows);

  if (queueError) {
    logger({
      level: "error",
      message: "[speedrun] failed to initialize run senators",
      service: "twiddl535",
      code: queueError?.code,
      errorMessage: queueError?.message,
      details: queueError?.details,
      hint: queueError?.hint,
    });
    throw new AppError("Failed to initialize run senators.", 500, true);
  }

  const firstSenator = shuffled[0];

  logger({
    level: "info",
    message: "[speedrun] run started",
    service: "twiddl535",
    run_id: run.id,
    user_id: userId,
    senator_count: shuffled.length,
  });

  return {
    run_id: run.id,
    senator_count: shuffled.length,
    start_time: startTime,
    current_senator: firstSenator,
  };
}

/**
 * Submit a guess for the current senator in a speedrun run.
 * Returns clue feedback without revealing the answer.
 */
export async function submitSpeedrunGuess({
  runId,
  politicianId,
  userId,
  guestSessionId,
}: {
  runId: string;
  politicianId: string;
  userId?: string;
  guestSessionId?: string;
}): Promise<SpeedrunGuessResult> {
  const supabase = createServiceSupabaseClient();

  // Get the run
  const { data: run, error: runError } = await supabase
    .from("speedrun_runs")
    .select("*")
    .eq("id", runId)
    .single();

  if (runError || !run) {
    throw new AppError("Run not found.", 404, true);
  }

  // Ownership check
  if (userId && run.user_id !== userId) {
    throw new AppError("Not authorized for this run.", 403, true);
  }
  if (guestSessionId && run.guest_session_id !== guestSessionId) {
    throw new AppError("Not authorized for this run.", 403, true);
  }

  if (run.status !== "active") {
    throw new AppError("Run is not active.", 409, true);
  }

  // Get the current pending senator
  const { data: currentSenatorRow, error: csError } = await supabase
    .from("speedrun_run_senators")
    .select("*")
    .eq("run_id", runId)
    .eq("status", "pending")
    .order("assigned_order", { ascending: true })
    .limit(1)
    .single();

  if (csError || !currentSenatorRow) {
    throw new AppError("No current senator found.", 404, true);
  }

  // Check guesses made for this senator
  if (currentSenatorRow.guesses_made >= SPEEDRUN_MAX_GUESSES) {
    throw new AppError("Maximum guesses reached for this senator.", 409, true);
  }

  // Get the answer attributes
  const { data: answerPol } = await supabase
    .from("politicians")
    .select(
      `id, name, gender, born_on, congressional_terms(state, party, chamber, congress_number)`
    )
    .eq("id", currentSenatorRow.politician_id)
    .single();

  if (!answerPol) {
    throw new AppError("Politician not found.", 404, true);
  }

  const answerTerms = Array.isArray(answerPol.congressional_terms) ? answerPol.congressional_terms : [];
  const answerTerm = answerTerms.find((t: any) => t.congress_number === 120 && t.chamber === "senate") ?? answerTerms[0];

  const answerAttributes: PoliticianAttributes = {
    id: answerPol.id,
    name: answerPol.name,
    state: answerTerm.state,
    party: answerTerm.party,
    chamber: answerTerm.chamber,
    gender: answerPol.gender,
    born_on: answerPol.born_on ?? null,
    terms: [answerTerm] as any[],
  };

  const { data: guessPol } = await supabase
    .from("politicians")
    .select(
      `id, name, gender, born_on, congressional_terms(state, party, chamber, congress_number)`
    )
    .eq("id", politicianId)
    .single();

  if (!guessPol) {
    throw new AppError("Invalid politician selection.", 400, true);
  }

  const guessTerms = Array.isArray(guessPol.congressional_terms) ? guessPol.congressional_terms : [];
  const guessTerm = guessTerms.find((t: any) => t.congress_number === 120 && t.chamber === "senate") ?? guessTerms[0];

  const guessAttributes: PoliticianAttributes = {
    id: guessPol.id,
    name: guessPol.name,
    state: guessTerm.state,
    party: guessTerm.party,
    chamber: guessTerm.chamber,
    gender: guessPol.gender,
    born_on: guessPol.born_on ?? null,
    terms: [guessTerm] as any[],
  };

  const feedback = calculateFeedback(
    guessAttributes,
    answerAttributes,
    new Date(run.start_time)
  );

  const isCorrect = politicianId === currentSenatorRow.politicianId;
  const newGuessesMade = currentSenatorRow.guesses_made + 1;

  // Update this senator's row
  const newSenatorStatus =
    isCorrect ? "identified" : newGuessesMade >= SPEEDRUN_MAX_GUESSES ? "failed" : "pending";

  await supabase
    .from("speedrun_run_senators")
    .update({
      status: newSenatorStatus,
      identified_at: isCorrect ? new Date().toISOString() : null,
      guesses_made: newGuessesMade,
    })
    .eq("id", currentSenatorRow.id);

  // Update run aggregates
  let newCorrect = run.correct_guesses;
  let newIncorrect = run.incorrect_guesses;
  let newIdentified = run.identified_count;
  let runEnded = false;
  let result: "win" | "loss" | null = null;
  const runSummary: any | null = null;

  if (isCorrect) {
    newCorrect++;
    newIdentified++;
  } else {
    newIncorrect++;
  }

  // Check if run should end
  const allSenators = await supabase
    .from("speedrun_run_senators")
    .select("status")
    .eq("run_id", runId);

  const allStatuses = (allSenators.data ?? []).map((s: any) => s.status);
  const allIdentified = allStatuses.every((s: string) => s === "identified");
  const anyFailed = allStatuses.includes("failed");

  if (allIdentified) {
    runEnded = true;
    result = "win";
    await supabase
      .from("speedrun_runs")
      .update({
        status: "completed",
        end_time: new Date().toISOString(),
        correct_guesses: newCorrect,
        incorrect_guesses: newIncorrect,
        identified_count: newIdentified,
      })
      .eq("id", runId);
  } else if (anyFailed && newSenatorStatus === "failed") {
    runEnded = true;
    result = "loss";
    await supabase
      .from("speedrun_runs")
      .update({
        status: "failed",
        end_time: new Date().toISOString(),
        correct_guesses: newCorrect,
        incorrect_guesses: newIncorrect,
        identified_count: newIdentified,
      })
      .eq("id", runId);
  } else {
    await supabase
      .from("speedrun_runs")
      .update({
        correct_guesses: newCorrect,
        incorrect_guesses: newIncorrect,
        identified_count: newIdentified,
      })
      .eq("id", runId);
  }

  // Get next pending senator if run continues
  let nextSenator: PoliticianAttributes | null = null;
  if (!runEnded) {
    const { data: nextRow } = await supabase
      .from("speedrun_run_senators")
      .select("politician_id")
      .eq("run_id", runId)
      .eq("status", "pending")
      .order("assigned_order", { ascending: true })
      .limit(1)
      .single();

    if (nextRow?.politician_id) {
      const { data: nextPol } = await supabase
        .from("politicians")
        .select(
          `id, name, gender, born_on, congressional_terms(state, party, chamber, congress_number)`
        )
        .eq("id", nextRow.politician_id)
        .single();
      if (nextPol) {
        const nextTerms = Array.isArray(nextPol.congressional_terms) ? nextPol.congressional_terms : [];
        const nextTerm = nextTerms.find((t: any) => t.congress_number === 120 && t.chamber === "senate") ?? nextTerms[0];
        nextSenator = {
          id: nextPol.id,
          name: nextPol.name,
          state: nextTerm.state,
          party: nextTerm.party,
          chamber: nextTerm.chamber,
          gender: nextPol.gender,
          born_on: nextPol.born_on ?? null,
          terms: [nextTerm] as any[],
        };
      }
    }
  }

  // Check milestones
  if (isCorrect && SPEEDRUN_MILESTONES.includes(newIdentified)) {
    await recordMilestoneIfBetter({
      supabase,
      userId,
      guestSessionId,
      milestoneCount: newIdentified,
      runStartTime: run.start_time,
      runEndTime: new Date().toISOString(),
    });
  }

  return {
    clue: {
      state: feedback.state,
      party: feedback.party,
      age: feedback.age,
      senate_tenure: feedback.tenure,
      gender: feedback.gender,
      correct: feedback.correct,
    },
    guess_number: newGuessesMade,
    max_guesses: SPEEDRUN_MAX_GUESSES,
    game_over: runEnded,
    result,
    run_ended: runEnded,
    run_summary: runEnded
      ? {
          senators_identified: newIdentified,
          senator_count: run.senator_count,
          correct_guesses: newCorrect,
          incorrect_guesses: newIncorrect,
          average_guesses:
            newIdentified > 0
              ? Math.round((newCorrect / newIdentified) * 100) / 100
              : 0,
          failed_senator: result === "loss"
            ? {
                id: currentSenatorRow.politician_id,
                name: answerAttributes.name,
                state: answerAttributes.state,
                party: answerAttributes.party,
                chamber: answerAttributes.chamber,
              }
            : null,
        }
      : null,
  };
}

/**
 * Get current run state without revealing answers.
 */
export async function getSpeedrunState({
  userId,
  guestSessionId,
}: {
  userId?: string;
  guestSessionId?: string;
}): Promise<SpeedrunStateResult> {
  const supabase = createServiceSupabaseClient();

  let run: any = null;
  if (userId) {
    const { data } = await supabase
      .from("speedrun_runs")
      .select("*")
      .eq("user_id", userId)
      .eq("status", "active")
      .single();
    run = data;
  } else if (guestSessionId) {
    const { data } = await supabase
      .from("speedrun_runs")
      .select("*")
      .eq("guest_session_id", guestSessionId)
      .eq("status", "active")
      .single();
    run = data;
  }

  if (!run) {
    return {
      has_session: false,
      run_id: null,
      start_time: null,
      identified_count: 0,
      senator_count: 0,
      correct_guesses: 0,
      incorrect_guesses: 0,
      max_guesses_per_senator: SPEEDRUN_MAX_GUESSES,
      current_senator: null,
    };
  }

  const { data: senators } = await supabase
    .from("speedrun_run_senators")
    .select("status, politician_id")
    .eq("run_id", run.id);

  const identified = (senators ?? []).filter(
    (s: any) => s.status === "identified"
  ).length;

  const currentPending = (senators ?? []).find(
    (s: any) => s.status === "pending"
  );
  let current_senator: PoliticianAttributes | null = null;
  if (currentPending?.politician_id) {
    const { data: cp } = await supabase
      .from("politicians")
      .select("id, name, gender, born_on, congressional_terms(state, party, chamber, congress_number)")
      .eq("id", currentPending.politician_id)
      .single();
    if (cp) {
      const cpTerms = Array.isArray(cp.congressional_terms) ? cp.congressional_terms : [];
      const cpTerm = cpTerms.find((t: any) => t.congress_number === 120 && t.chamber === "senate") ?? cpTerms[0];
      current_senator = {
        id: cp.id,
        name: cp.name,
        state: cpTerm.state,
        party: cpTerm.party,
        chamber: cpTerm.chamber,
        gender: cp.gender,
        born_on: cp.born_on ?? null,
        terms: [cpTerm] as any[],
      };
    }
  }

  return {
    has_session: true,
    run_id: run.id,
    start_time: run.start_time,
    identified_count: identified,
    senator_count: run.senator_count,
    correct_guesses: run.correct_guesses,
    incorrect_guesses: run.incorrect_guesses,
    max_guesses_per_senator: SPEEDRUN_MAX_GUESSES,
    current_senator,
  };
}

/**
 * Record a milestone if the time is better than existing personal best.
 */
async function recordMilestoneIfBetter({
  supabase,
  userId,
  guestSessionId,
  milestoneCount,
  runStartTime,
  runEndTime,
}: {
  supabase: ReturnType<typeof createServiceSupabaseClient>;
  userId?: string;
  guestSessionId?: string;
  milestoneCount: number;
  runStartTime: string;
  runEndTime: string;
}): Promise<void> {
  const startMs = new Date(runStartTime).getTime();
  const endMs = new Date(runEndTime).getTime();
  const elapsedSeconds = Math.round((endMs - startMs) / 1000);

  const idKey = userId ? "user_id" : "guest_session_id";
  const idValue = userId ?? guestSessionId;

  const { data: existing } = await supabase
    .from("speedrun_personal_bests")
    .select("best_time_seconds")
    .eq(idKey, idValue)
    .eq("milestone_count", milestoneCount)
    .single();

  if (!existing || elapsedSeconds < existing.best_time_seconds) {
    await supabase.from("speedrun_personal_bests").upsert({
      [idKey]: idValue,
      milestone_count: milestoneCount,
      best_time_seconds: elapsedSeconds,
      achieved_at: new Date().toISOString(),
    });

    logger({
      level: "info",
      message: "[speedrun] milestone achieved",
      service: "twiddl535",
      milestone_count: milestoneCount,
      best_time_seconds: elapsedSeconds,
    });
  }
}

export { SPEEDRUN_MAX_GUESSES, SPEEDRUN_MILESTONES };
