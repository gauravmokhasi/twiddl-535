/**
 * Congress cycle management — server-only.
 *
 * Creates a fresh randomized cycle for each new Congress, beginning on the
 * official start date (normally January 3 of an odd-numbered year).
 *
 * Guarantees:
 *   - A fresh randomized cycle per Congress (idempotent creation).
 *   - Never repeat a politician within a cycle (DB-level unique index +
 *     application checks).
 *   - Cycle membership and schedule stay private (server-only).
 *   - Never reset or delete old cycles, published puzzles, or player results.
 *   - Safe procedure for adding newly confirmed people to an active cycle.
 *   - Admin preview of the next unpublished queue (not public).
 */

import { createServiceSupabaseClient } from "@/lib/supabase/server";
import { logger } from "@/lib/logging";
import { getTodayNewYorkDate } from "@/domain/puzzle";

/**
 * Create a new Congress cycle idempotently.
 *
 * If a cycle with the given congress_number already exists, returns it
 * (no duplicate cycle or assignments are created).
 *
 * Returns { cycle, created } where created is true only when a new row was
 * inserted.
 */
export async function createCycle({
  supabase,
  congressNumber,
  effectiveDate,
}: {
  supabase: ReturnType<typeof createServiceSupabaseClient>;
  congressNumber: number;
  effectiveDate: string; // YYYY-MM-DD
}): Promise<{ cycle: { id: string; congress_number: number }; created: boolean }> {
  // Idempotent: check for an existing cycle first.
  const { data: existing } = await supabase
    .from("congress_cycles")
    .select("id, congress_number")
    .eq("congress_number", congressNumber)
    .single();

  if (existing) {
    return { cycle: { id: existing.id, congress_number: existing.congress_number }, created: false };
  }

  const status = new Date(effectiveDate) <= new Date(getTodayNewYorkDate()) ? "active" : "planning";

  const { data, error } = await supabase
    .from("congress_cycles")
    .insert({
      congress_number: congressNumber,
      effective_date: effectiveDate,
      status,
    })
    .select("id, congress_number")
    .single();

  if (error || !data) {
    throw new Error(`Failed to create cycle: ${error?.message ?? "unknown"}`);
  }

  logger({
    level: "info",
    message: "[roster] cycle created",
    service: "twiddl535",
    congress_number: congressNumber,
    effective_date: effectiveDate,
    cycle_id: data.id,
  });

  return { cycle: { id: data.id, congress_number: data.congress_number }, created: true };
}

/**
 * Get the active (or planning) cycle for a congress number, creating it if
 * it does not exist. Convenience wrapper around createCycle.
 */
export async function ensureCycle({
  supabase,
  congressNumber,
  effectiveDate,
}: {
  supabase: ReturnType<typeof createServiceSupabaseClient>;
  congressNumber: number;
  effectiveDate: string;
}): Promise<{ id: string; congress_number: number }> {
  const { cycle } = await createCycle({ supabase, congressNumber, effectiveDate });
  return cycle;
}

/**
 * Add newly confirmed politicians to an active cycle's eligible roster and
 * unpublished queue without duplicating anyone already assigned in that
 * cycle.
 *
 * Politicians already in eligible_roster, unpublished_queue, or already
 * published in a daily_puzzle for this cycle are skipped.
 */
export async function addConfirmedToCycle({
  supabase,
  cycleId,
  politicianIds,
  sourceId,
}: {
  supabase: ReturnType<typeof createServiceSupabaseClient>;
  cycleId: string;
  politicianIds: string[];
  sourceId: string;
}): Promise<{ addedToEligible: number; addedToQueue: number; skipped: number }> {
  let addedToEligible = 0;
  let addedToQueue = 0;
  let skipped = 0;

  const [eligibleRows, queueRows, publishedRows] = await Promise.all([
    supabase
      .from("eligible_roster")
      .select("politician_id")
      .eq("cycle_id", cycleId)
      .eq("status", "eligible"),
    supabase
      .from("unpublished_queue")
      .select("politician_id")
      .eq("cycle_id", cycleId)
      .eq("status", "pending"),
    supabase.from("daily_puzzles").select("politician_id").eq("congress_cycle_id", cycleId),
  ]);

  const eligibleIds = new Set((eligibleRows.data ?? []).map((r) => r.politician_id));
  const queueIds = new Set((queueRows.data ?? []).map((r) => r.politician_id));
  const publishedIds = new Set((publishedRows.data ?? []).map((r) => r.politician_id));

  const { data: maxOrderRow } = await supabase
    .from("unpublished_queue")
    .select("assigned_order")
    .eq("cycle_id", cycleId)
    .order("assigned_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  let nextOrder = (maxOrderRow?.assigned_order ?? 0) + 1;

  for (const politicianId of politicianIds) {
    if (
      eligibleIds.has(politicianId) ||
      queueIds.has(politicianId) ||
      publishedIds.has(politicianId)
    ) {
      skipped++;
      continue;
    }

    const { error: insertError } = await supabase.from("eligible_roster").insert({
      cycle_id: cycleId,
      politician_id: politicianId,
      status: "eligible",
    });

    if (insertError) {
      skipped++;
      continue;
    }
    addedToEligible++;
    eligibleIds.add(politicianId);

    const { error: queueError } = await supabase.from("unpublished_queue").insert({
      cycle_id: cycleId,
      politician_id: politicianId,
      assigned_order: nextOrder,
      status: "pending",
    });

    if (queueError) {
      logger({
        level: "error",
        message: "[roster] failed to queue politician",
        service: "twiddl535",
        cycle_id: cycleId,
        politician_id: politicianId,
        error: queueError.message,
      });
      continue;
    }
    addedToQueue++;
    queueIds.add(politicianId);
    nextOrder++;
  }

  logger({
    level: "info",
    message: "[roster] added confirmed members to cycle",
    service: "twiddl535",
    cycle_id: cycleId,
    added_to_eligible: addedToEligible,
    added_to_queue: addedToQueue,
    skipped,
  });

  return { addedToEligible, addedToQueue, skipped };
}

/**
 * Admin preview of the next unpublished queue (politician names only — no
 * answer revelation beyond what is already publicly knowable). Does not
 * expose the full randomized order or future schedule beyond names.
 */
export async function previewUnpublishedQueue({
  supabase,
  cycleId,
  limit = 10,
}: {
  supabase: ReturnType<typeof createServiceSupabaseClient>;
  cycleId: string;
  limit?: number;
}): Promise<Array<{
  politician_id: string;
  name: string;
  state: string;
  chamber: string;
  assigned_order: number;
}>> {
  const { data, error } = await supabase
    .from("unpublished_queue")
    .select("assigned_order, politicians(id, name, state, chamber)")
    .eq("cycle_id", cycleId)
    .eq("status", "pending")
    .order("assigned_order", { ascending: true })
    .limit(limit);

  if (error || !data) {
    return [];
  }

  return data.map((row: any) => ({
    politician_id: row.politicians[0]?.id,
    name: row.politicians[0]?.name,
    state: row.politicians[0]?.state,
    chamber: row.politicians[0]?.chamber,
    assigned_order: row.assigned_order,
  }));
}

/**
 * Mark a cycle as ended (called when a new Congress begins). Does not
 * delete any data; old cycles, puzzles, and results are preserved.
 */
export async function endCycle({
  supabase,
  cycleId,
}: {
  supabase: ReturnType<typeof createServiceSupabaseClient>;
  cycleId: string;
}): Promise<void> {
  const { error } = await supabase
    .from("congress_cycles")
    .update({ status: "ended", ended_at: new Date().toISOString() })
    .eq("id", cycleId);

  if (error) {
    throw new Error(`Failed to end cycle: ${error.message}`);
  }

  logger({
    level: "info",
    message: "[roster] cycle ended",
    service: "twiddl535",
    cycle_id: cycleId,
  });
}
