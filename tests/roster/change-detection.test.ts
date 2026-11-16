import { describe, it, expect, vi, beforeEach } from "vitest";
import { checkRosterChanges } from "../../services/roster/check";
import { createMockSupabase } from "./__mock_supabase";
import type { SupabaseClient } from "@supabase/supabase-js";

const asMockClient = (m: ReturnType<typeof createMockSupabase>) =>
  m as unknown as SupabaseClient;

// Mock the sources module so checkRosterChanges uses controlled data.
vi.mock("../../services/roster/sources", () => ({
  ROSTER_SOURCES: [],
}));

import { ROSTER_SOURCES } from "../../services/roster/sources";

const mockSources = ROSTER_SOURCES as any[];

function makeSupabase({
  eligible = [],
  queue = [],
  published = [],
  politicians = [],
}: {
  eligible?: any[];
  queue?: any[];
  published?: any[];
  politicians?: any[];
} = {}) {
  const supabase = createMockSupabase();
  supabase.setTable("eligible_roster", eligible);
  supabase.setTable("unpublished_queue", queue);
  supabase.setTable("daily_puzzles", published);
  supabase.setTable("politicians", politicians);
  supabase.setTable("roster_verification_checks", []);
  return supabase;
}

describe("checkRosterChanges", () => {
  beforeEach(() => {
    mockSources.length = 0;
  });

  it("records failure and makes no changes when all sources fail", async () => {
    mockSources.push({
      name: "congress.gov",
      authoritative: true,
      fetch: async () => ({ members: [], error: "unavailable" }),
    });

    const supabase = makeSupabase();
    const { plan, verification } = await checkRosterChanges({
      supabase: asMockClient(supabase),
      cycleId: "cycle-1",
    });

    expect(verification.status).toBe("failure");
    expect(plan.actions).toEqual([]);
    expect(plan.summary).toContain("no roster changes made");
  });

  it("proposes an add for a newly confirmed authoritative member not yet in roster", async () => {
    mockSources.push({
      name: "congress.gov",
      authoritative: true,
      fetch: async () => ({
        members: [
          {
            externalId: "B000999",
            bioGuideId: "B000999",
            name: "New Member",
            state: "TX",
            chamber: "house",
            party: "Republican",
            confirmationStatus: "confirmed",
            confirmationReason: "Election certified",
            sourceUrl: "https://congress.gov/member/B000999",
            termStart: "2027-01-03",
          },
        ],
      }),
    });

    const supabase = makeSupabase({
      eligible: [],
      queue: [],
      published: [],
      politicians: [], // not yet in DB
    });

    const { plan } = await checkRosterChanges({
      supabase: asMockClient(supabase),
      cycleId: "cycle-1",
    });

    const adds = plan.actions.filter((a: any) => a.type === "add");
    expect(adds.length).toBe(1);
    expect(adds[0].politician.name).toBe("New Member");
    expect(adds[0].autoApply).toBe(true);
  });

  it("does not propose a duplicate add for a member already in the eligible roster", async () => {
    mockSources.push({
      name: "congress.gov",
      authoritative: true,
      fetch: async () => ({
        members: [
          {
            externalId: "B000001",
            bioGuideId: "B000001",
            name: "Existing Member",
            state: "CA",
            chamber: "house",
            party: "Democrat",
            confirmationStatus: "confirmed",
            confirmationReason: "Incumbent",
            sourceUrl: "https://congress.gov/member/B000001",
            termStart: "2027-01-03",
          },
        ],
      }),
    });

    const supabase = makeSupabase({
      eligible: [{ politician_id: "p-1", cycle_id: "cycle-1", status: "eligible" }],
      queue: [],
      published: [],
      politicians: [{ id: "p-1", bio_guide_id: "B000001", name: "Existing Member" }],
    });

    const { plan } = await checkRosterChanges({
      supabase: asMockClient(supabase),
      cycleId: "cycle-1",
    });
    expect(plan.actions).toEqual([]);
  });

  it("does not re-add a member already published in a puzzle this cycle (no repeats)", async () => {
    mockSources.push({
      name: "congress.gov",
      authoritative: true,
      fetch: async () => ({
        members: [
          {
            externalId: "B000001",
            bioGuideId: "B000001",
            name: "Published Member",
            state: "CA",
            chamber: "house",
            party: "Democrat",
            confirmationStatus: "confirmed",
            confirmationReason: "Incumbent",
            sourceUrl: "https://congress.gov/member/B000001",
            termStart: "2027-01-03",
          },
        ],
      }),
    });

    const supabase = makeSupabase({
      eligible: [],
      queue: [],
      published: [{ politician_id: "p-1", congress_cycle_id: "cycle-1" }],
      politicians: [{ id: "p-1", bio_guide_id: "B000001", name: "Published Member" }],
    });

    const { plan } = await checkRosterChanges({
      supabase: asMockClient(supabase),
      cycleId: "cycle-1",
    });
    expect(plan.actions).toEqual([]);
  });

  it("treats projected results as non-confirmed (no eligibility)", async () => {
    mockSources.push({
      name: "congress.gov",
      authoritative: true,
      fetch: async () => ({
        members: [
          {
            externalId: "B000998",
            bioGuideId: "B000998",
            name: "Projected Winner",
            state: "FL",
            chamber: "senate",
            party: "Republican",
            confirmationStatus: "projected",
            confirmationReason: "Media projection only",
            sourceUrl: "https://example.com/projection",
            termStart: "2027-01-03",
          },
        ],
      }),
    });

    const supabase = makeSupabase({
      eligible: [],
      queue: [],
      published: [],
      politicians: [],
    });

    const { plan } = await checkRosterChanges({
      supabase: asMockClient(supabase),
      cycleId: "cycle-1",
    });
    // Projected -> not authoritative confirmation -> skipped, no add action.
    expect(plan.actions.filter((a: any) => a.type === "add")).toEqual([]);
  });
});
