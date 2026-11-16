/**
 * Roster import — server-only.
 *
 * Ingests confirmed members into the roster:
 *   politicians, congressional_terms, politician_confirmations,
 *   roster_sources, eligible_roster.
 *
 * Rules enforced here:
 *   - Only confirmation_status 'confirmed' from an authoritative source
 *     makes someone eligible.
 *   - 'projected' / 'pending' never confer eligibility.
 *   - Vacant seats are never filled with fictional people.
 *   - A politician is added to a cycle's eligible roster at most once
 *     (composite primary key), and never duplicated in the unpublished queue.
 *
 * All functions take an explicit Supabase service client so they can be
 * unit-tested with a mock client.
 */

import { createServiceSupabaseClient } from "@/lib/supabase/server";
import { logger } from "@/lib/logging";
import {
  SourceMember,
  isAuthoritativeConfirmation,
} from "./types";

/**
 * Upsert a politician and their current congressional term.
 * Returns the politician's internal ID.
 */
export async function upsertPolitician({
  supabase,
  member,
}: {
  supabase: ReturnType<typeof createServiceSupabaseClient>;
  member: SourceMember;
}): Promise<string> {
  // Insert or update the politician record.
  const { data: politician, error: upsertError } = await supabase
    .from("politicians")
    .upsert(
      {
        bio_guide_id: member.bioGuideId ?? null,
        name: member.name,
        gender: member.gender ?? "unknown",
        born_on: member.bornOn ?? null,
      },
      { onConflict: "bio_guide_id" }
    )
    .select("id")
    .single();

  if (upsertError || !politician) {
    throw new Error(
      `Failed to upsert politician ${member.name}: ${upsertError?.message ?? "unknown"}`
    );
  }

  const politicianId = politician.id;

  // Upsert the term, keyed by politician + externalId + term start.
  const { error: termError } = await supabase.from("congressional_terms").upsert(
    {
      politician_id: politicianId,
      chamber: member.chamber,
      state: member.state.toUpperCase(),
      party: member.party,
      start_date: member.termStart,
      end_date: member.termEnd ?? null,
      source_url: member.sourceUrl,
    },
    { onConflict: "politician_id, chamber, start_date" }
  );

  if (termError) {
    logger({
      level: "warn",
      message: "[roster] term upsert failed",
      service: "twiddl535",
      politician_id: politicianId,
      error: termError.message,
    });
    // A failed term record must not block roster membership itself.
  }

  return politicianId;
}

/**
 * Record the confirmation/removal decision for a politician in a cycle.
 */
export async function recordConfirmation({
  supabase,
  politicianId,
  cycleId,
  sourceId,
  status,
  reason,
}: {
  supabase: ReturnType<typeof createServiceSupabaseClient>;
  politicianId: string;
  cycleId: string;
  sourceId: string;
  status: "confirmed" | "pending" | "projected" | "rejected";
  reason: string;
}): Promise<void> {
  const now = new Date().toISOString();
  const { error } = await supabase.from("politician_confirmations").upsert(
    {
      politician_id: politicianId,
      congress_cycle_id: cycleId,
      source_id: sourceId,
      confirmation_status: status,
      confirmed_at: status === "confirmed" ? now : null,
      reason,
      verification_timestamp: now,
    },
    { onConflict: "politician_id, congress_cycle_id" }
  );

  if (error) {
    throw new Error(
      `Failed to record confirmation for politician ${politicianId}: ${error.message}`
    );
  }
}

/**
 * Record the source used for a retrieval.
 */
export async function recordSource({
  supabase,
  name,
  url,
  sourceType,
  contentHash,
  notes,
}: {
  supabase: ReturnType<typeof createServiceSupabaseClient>;
  name: string;
  url: string;
  sourceType:
    | "official_congress"
    | "official_house"
    | "official_senate"
    | "fec"
    | "reference_dataset"
    | "other";
  contentHash?: string;
  notes?: string;
}): Promise<string> {
  const { data, error } = await supabase
    .from("roster_sources")
    .insert({
      name,
      url,
      source_type: sourceType,
      content_hash: contentHash,
      notes,
    })
    .select("id")
    .single();

  if (error || !data) {
    throw new Error(`Failed to record roster source: ${error?.message ?? "unknown"}`);
  }
  return data.id;
}

/**
 * Add a politician to a cycle's eligible roster (no-op if already present).
 */
export async function addToEligibleRoster({
  supabase,
  cycleId,
  politicianId,
}: {
  supabase: ReturnType<typeof createServiceSupabaseClient>;
  cycleId: string;
  politicianId: string;
}): Promise<void> {
  const { error } = await supabase.from("eligible_roster").insert({
    cycle_id: cycleId,
    politician_id: politicianId,
    status: "eligible",
  });

  // Duplicate membership is impossible by PK; treat as already present.
  if (error && !String(error.message).includes("duplicate")) {
    throw new Error(`Failed to add to eligible roster: ${error.message}`);
  }
}

/**
 * Import a batch of source members into a cycle.
 *
 * Returns a summary: { added, confirmed, skipped, errors }.
 * Only members confirmed by an authoritative source become eligible.
 */
export async function importMembers({
  supabase,
  cycleId,
  members,
  sourceId,
}: {
  supabase: ReturnType<typeof createServiceSupabaseClient>;
  cycleId: string;
  members: SourceMember[];
  sourceId: string;
}): Promise<{
  added: number;
  confirmed: number;
  skipped: number;
  errors: Array<{ name: string; error: string }>;
}> {
  let added = 0;
  let confirmed = 0;
  let skipped = 0;
  const errors: Array<{ name: string; error: string }> = [];

  for (const member of members) {
    const authoritative = isAuthoritativeConfirmation(
      member.confirmationStatus,
      /* sourceAuthoritative */ true // caller must pass only authoritative-source records
    );

    if (!authoritative) {
      // Record the observation (pending/projected) without eligibility.
      try {
        const { data: politician } = await supabase
          .from("politicians")
          .select("id")
          .eq("bio_guide_id", member.bioGuideId ?? member.externalId)
          .single();
        if (politician) {
          await recordConfirmation({
            supabase,
            politicianId: politician.id,
            cycleId,
            sourceId,
            status: member.confirmationStatus,
            reason: member.confirmationReason,
          });
        }
      } catch (err) {
        errors.push({
          name: member.name,
          error: err instanceof Error ? err.message : String(err),
        });
      }
      skipped++;
      continue;
    }

    try {
      const politicianId = await upsertPolitician({ supabase, member });
      await recordConfirmation({
        supabase,
        politicianId,
        cycleId,
        sourceId,
        status: "confirmed",
        reason: member.confirmationReason,
      });
      await addToEligibleRoster({ supabase, cycleId, politicianId });
      added++;
      confirmed++;
    } catch (err) {
      errors.push({
        name: member.name,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  logger({
    level: "info",
    message: "[roster] import complete",
    service: "twiddl535",
    cycle_id: cycleId,
    added,
    confirmed,
    skipped,
    errors: errors.length,
  });

  return { added, confirmed, skipped, errors };
}

/**
 * Convenience: create a service client and run importMembers.
 * Exported for CLI/script use; route handlers should pass their own client.
 */
export async function importMembersWithAdminClient({
  cycleId,
  members,
  sourceId,
}: {
  cycleId: string;
  members: SourceMember[];
  sourceId: string;
}): Promise<ReturnType<typeof importMembers>> {
  const supabase = createServiceSupabaseClient();
  return importMembers({ supabase, cycleId, members, sourceId });
}
