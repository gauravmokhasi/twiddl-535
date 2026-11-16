import { describe, it, expect } from "vitest";
import { createCycle, addConfirmedToCycle } from "../../services/roster/cycle";
import { createMockSupabase } from "./__mock_supabase";
import type { SupabaseClient } from "@supabase/supabase-js";

// MockSupabase is structurally compatible with the service-client subset used
// by roster services; cast to any at call sites to keep tests focused on logic.
const asMockClient = (m: ReturnType<typeof createMockSupabase>) =>
  m as unknown as SupabaseClient;

function makeSupabase({
  cycles = [],
  eligible = [],
  queue = [],
  published = [],
}: {
  cycles?: any[];
  eligible?: any[];
  queue?: any[];
  published?: any[];
} = {}) {
  const supabase = createMockSupabase();
  supabase.setTable("congress_cycles", cycles);
  supabase.setTable("eligible_roster", eligible);
  supabase.setTable("unpublished_queue", queue);
  supabase.setTable("daily_puzzles", published);
  return supabase;
}

describe("createCycle", () => {
  it("creates a new cycle when none exists", async () => {
    const supabase = makeSupabase({ cycles: [] });
    const { cycle, created } = await createCycle({
      supabase: asMockClient(supabase),
      congressNumber: 120,
      effectiveDate: "2027-01-03",
    });
    expect(created).toBe(true);
    expect(cycle.congress_number).toBe(120);
  });

  it("returns existing cycle without duplicating (idempotent)", async () => {
    const supabase = makeSupabase({
      cycles: [{ id: "existing-cycle", congress_number: 120 }],
    });
    const { cycle, created } = await createCycle({
      supabase: asMockClient(supabase),
      congressNumber: 120,
      effectiveDate: "2027-01-03",
    });
    expect(created).toBe(false);
    expect(cycle.id).toBe("existing-cycle");
  });
});

describe("addConfirmedToCycle", () => {
  it("adds confirmed politicians to eligible roster and queue without duplicating", async () => {
    const supabase = makeSupabase({
      eligible: [],
      queue: [],
      published: [],
    });

    const result = await addConfirmedToCycle({
      supabase: asMockClient(supabase),
      cycleId: "cycle-1",
      politicianIds: ["p-1", "p-2"],
      sourceId: "source-1",
    });

    expect(result.addedToEligible).toBe(2);
    expect(result.addedToQueue).toBe(2);
    expect(result.skipped).toBe(0);
  });

  it("skips politicians already eligible or queued or published (no repeats in cycle)", async () => {
    const supabase = makeSupabase({
      eligible: [{ politician_id: "p-1", cycle_id: "cycle-1", status: "eligible" }],
      queue: [{ politician_id: "p-2", cycle_id: "cycle-1", status: "pending" }],
      published: [{ politician_id: "p-3", congress_cycle_id: "cycle-1" }],
    });

    const result = await addConfirmedToCycle({
      supabase: asMockClient(supabase),
      cycleId: "cycle-1",
      politicianIds: ["p-1", "p-2", "p-3", "p-4"],
      sourceId: "source-1",
    });

    expect(result.skipped).toBe(3);
    expect(result.addedToEligible).toBe(1); // only p-4
    expect(result.addedToQueue).toBe(1);
  });
});
