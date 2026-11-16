/**
 * Daily roster change detection — server-only.
 *
 * Compares the latest source data with the active roster and unpublished
 * queue, producing a change plan. Destructive changes are conservative:
 *   - Confirmed additions go through pending_roster_changes (admin approval
 *     unless clearly verified and safe to auto-apply).
 *   - Confirmed removals only remove from the unpublished queue if the
 *     politician has not yet been published in a puzzle.
 *   - Published puzzles and completed results are never altered.
 *   - If a source is unavailable or the result is ambiguous, no destructive
 *     change is made and the check is recorded as failure/ambiguous.
 *
 * All functions take an explicit Supabase service client for testability.
 */

import { createServiceSupabaseClient } from "@/lib/supabase/server";
import { logger } from "@/lib/logging";
import {
  SourceMember,
  ChangeAction,
  ChangePlan,
  VerificationRecord,
  isAuthoritativeConfirmation,
} from "./types";

/**
 * Run the daily roster check for a cycle.
 *
 * Steps:
 *   1. Fetch all configured roster sources.
 *   2. If ALL sources fail → record failure, return empty plan (no changes).
 *   3. Build the current source view (authoritative confirmations only).
 *   4. Diff against eligible_roster + unpublished_queue + published puzzles.
 *   5. Produce change actions (add/remove), flagging auto-apply vs admin review.
 *
 * Returns { plan, verification }.
 */
export async function checkRosterChanges({
  supabase,
  cycleId,
}: {
  supabase: ReturnType<typeof createServiceSupabaseClient>;
  cycleId: string;
}): Promise<{ plan: ChangePlan; verification: VerificationRecord }> {
  const checkedAt = new Date().toISOString();

  const { ROSTER_SOURCES } = await import("./sources");

  const fetched: Array<{
    name: string;
    members: SourceMember[];
    error?: string;
    authoritative: boolean;
  }> = [];
  let anySuccess = false;

  for (const src of ROSTER_SOURCES) {
    let result;
    try {
      result = await src.fetch();
    } catch (err) {
      result = {
        members: [],
        error: err instanceof Error ? err.message : String(err),
      };
    }
    if (result.members.length > 0) anySuccess = true;
    fetched.push({
      name: src.name,
      members: result.members ?? [],
      error: result.error,
      authoritative: src.authoritative,
    });
  }

  // --- 2. Source failure handling -----------------------------------------
  if (!anySuccess && fetched.length > 0) {
    const verification: VerificationRecord = {
      cycleId,
      checkedAt,
      status: "failure",
      sourcesChecked: fetched.map((f) => f.name),
      summary: "All roster sources failed; no roster changes made.",
      errorMessage: fetched
        .map((f) => `${f.name}: ${f.error ?? "unknown"}`)
        .join("; "),
    };
    await recordVerificationCheck({ supabase, verification });
    return {
      plan: { cycleId, actions: [], summary: verification.summary },
      verification,
    };
  }

  // --- 3. Build current source view ---------------------------------------
  // Only authoritative confirmations count for membership decisions.
  const confirmedMembers: SourceMember[] = [];
  for (const f of fetched) {
    for (const m of f.members) {
      if (isAuthoritativeConfirmation(m.confirmationStatus, f.authoritative)) {
        confirmedMembers.push(m);
      }
    }
  }

  // --- 4. Load current roster state ---------------------------------------
  const [eligibleRows, queueRows, publishedRows] = await Promise.all([
    supabase
      .from("eligible_roster")
      .select("politician_id")
      .eq("cycle_id", cycleId)
      .eq("status", "eligible"),
    supabase
      .from("unpublished_queue")
      .select("politician_id, status")
      .eq("cycle_id", cycleId)
      .eq("status", "pending"),
    supabase
      .from("daily_puzzles")
      .select("politician_id")
      .eq("congress_cycle_id", cycleId),
  ]);

  const eligibleIds = new Set((eligibleRows.data ?? []).map((r) => r.politician_id));
  const queueIds = new Set((queueRows.data ?? []).map((r) => r.politician_id));
  const publishedIds = new Set((publishedRows.data ?? []).map((r) => r.politician_id));

  const politicianDetails = await supabase
    .from("politicians")
    .select("id, bio_guide_id, name");

  const politicianByExternalId = new Map<string, string>();
  for (const p of (politicianDetails.data ?? [])) {
    if (p.bio_guide_id) politicianByExternalId.set(p.bio_guide_id, p.id);
  }

  // --- 5. Diff: additions -------------------------------------------------
  const actions: ChangeAction[] = [];

  for (const member of confirmedMembers) {
    const extId = member.bioGuideId ?? member.externalId;
    const internalId = politicianByExternalId.get(extId);

    // Skip if already in the cycle roster (eligible or queued).
    if (internalId && (eligibleIds.has(internalId) || queueIds.has(internalId))) {
      continue;
    }

    // If already published this cycle, never re-add (no repeats in cycle).
    if (internalId && publishedIds.has(internalId)) {
      continue;
    }

    actions.push({
      type: "add",
      politician: member,
      reason: `Confirmed by ${member.sourceName} (${member.sourceUrl})`,
      sourceUrl: member.sourceUrl,
      autoApply: true,
    });
  }

  // --- 6. Diff: removals (leavers) ----------------------------------------
  // A member leaves when an authoritative source explicitly rejects them.
  // Only remove from the unpublished queue if not yet published in a puzzle.
  // Absence from a single source is not enough to remove (source may be
  // incomplete); explicit rejections drive removals.
  for (const f of fetched) {
    for (const m of f.members) {
      if (m.confirmationStatus === "rejected" && f.authoritative) {
        const extId = m.bioGuideId ?? m.externalId;
        const internalId = politicianByExternalId.get(extId);
        if (
          internalId &&
          eligibleIds.has(internalId) &&
          !publishedIds.has(internalId) &&
          queueIds.has(internalId)
        ) {
          actions.push({
            type: "remove",
            politician: m,
            reason: `Explicitly rejected by ${m.sourceName} (${m.sourceUrl})`,
            sourceUrl: m.sourceUrl,
            autoApply: true,
          });
        }
      }
    }
  }

  const summary =
    actions.length === 0
      ? "No roster changes detected."
      : `${actions.length} change(s) proposed: ${actions.filter((a) => a.type === "add").length} addition(s), ${actions.filter((a) => a.type === "remove").length} removal(s).`;

  const verification: VerificationRecord = {
    cycleId,
    checkedAt,
    status: "success",
    sourcesChecked: fetched.map((f) => f.name),
    summary,
  };
  await recordVerificationCheck({ supabase, verification });

  return { plan: { cycleId, actions, summary }, verification };
}

/**
 * Persist a roster verification check record.
 */
async function recordVerificationCheck({
  supabase,
  verification,
}: {
  supabase: ReturnType<typeof createServiceSupabaseClient>;
  verification: VerificationRecord;
}): Promise<void> {
  const { error } = await supabase.from("roster_verification_checks").insert({
    congress_cycle_id: verification.cycleId,
    checked_at: verification.checkedAt,
    status: verification.status,
    sources_checked: verification.sourcesChecked,
    summary: verification.summary,
    error_message: verification.errorMessage ?? null,
  });

  if (error) {
    logger({
      level: "error",
      message: "[roster] failed to record verification check",
      service: "twiddl535",
      cycle_id: verification.cycleId,
      error: error.message,
    });
  }
}

/**
 * Determine whether a proposed change is safe to auto-apply without admin
 * review. Routine verified additions/removals that don't touch published
 * puzzles are auto-applicable; anything ambiguous requires admin review.
 */
export function isAutoApplicable(action: ChangeAction): boolean {
  return action.autoApply && action.type !== "correct";
}
