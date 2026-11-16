import { describe, it, expect, vi, beforeEach } from "vitest";
import { createPendingChange } from "../../services/admin/roster-changes";
import { createMockSupabase } from "./__mock_supabase";
import type { SupabaseClient } from "@supabase/supabase-js";

const asMockClient = (m: ReturnType<typeof createMockSupabase>) =>
  m as unknown as SupabaseClient;

const mockSupabase = createMockSupabase();
vi.mock("@/lib/supabase/server", () => ({
  createServiceSupabaseClient: () => mockSupabase,
}));

vi.mock("@/lib/email/brevo", () => ({
  sendEmail: vi.fn(),
}));

// Mock admin authorization.
vi.mock("../../services/admin/admin", () => ({
  isAdmin: async () => true,
}));

import { sendEmail } from "@/lib/email/brevo";
const sendEmailMock = vi.mocked(sendEmail);

beforeEach(() => {
  mockSupabase.clearCalls();
  sendEmailMock.mockClear();
  sendEmailMock.mockResolvedValue(undefined);
  process.env.ADMIN_BOOTSTRAP_EMAIL = "admin@example.com";
  process.env.ADMIN_NOTIFICATION_EMAIL = "admin@example.com";
  mockSupabase.setTable("pending_roster_changes", []);
  mockSupabase.setTable("admin_audit_events", []);
  mockSupabase.setTable("admin_memberships", [{ user_id: "admin-1" }]);
  mockSupabase.setTable("politicians", [{ id: "p-1", name: "Jane Doe" }]);
});

describe("roster change email suppression", () => {
  it("sends an email when a new pending change requires admin review (autoApply=false)", async () => {
    await createPendingChange({
      supabase: asMockClient(mockSupabase),
      changeType: "add",
      politicianId: "p-1",
      cycleId: "cycle-1",
      sourceId: "source-1",
      reason: "Confirmed by congress.gov",
      evidenceUrl: "https://congress.gov/member/B000001",
      autoApply: false,
      actorUserId: "admin-1",
    });

    expect(sendEmailMock).toHaveBeenCalledTimes(1);
    const call = sendEmailMock.mock.calls[0][0];
    expect(call.subject).toContain("roster change awaiting review");
    expect(call.to).toBeDefined();

    const emailUpdates = mockSupabase.calls.filter(
      (c: any) =>
        c.method === "update" &&
        c.table === "pending_roster_changes" &&
        JSON.stringify(c.args[0]).includes("email_sent")
    );
    expect(emailUpdates.length).toBeGreaterThan(0);
  });

  it("does NOT send an email when the change is auto-applied (autoApply=true)", async () => {
    await createPendingChange({
      supabase: asMockClient(mockSupabase),
      changeType: "add",
      politicianId: "p-1",
      cycleId: "cycle-1",
      sourceId: "source-1",
      reason: "Routine verified addition",
      evidenceUrl: "https://congress.gov/member/B000001",
      autoApply: true,
      actorUserId: "admin-1",
    });

    expect(sendEmailMock).toHaveBeenCalledTimes(0);
  });

  it("does NOT send repeated emails for the same pending item (email_sent already true)", async () => {
    mockSupabase.setOverride("pending_roster_changes", {
      id: "change-1",
      email_sent: true,
    });

    await createPendingChange({
      supabase: asMockClient(mockSupabase),
      changeType: "add",
      politicianId: "p-1",
      cycleId: "cycle-1",
      sourceId: "source-1",
      reason: "Confirmed by congress.gov",
      evidenceUrl: "https://congress.gov/member/B000001",
      autoApply: false,
      actorUserId: "admin-1",
    });

    expect(sendEmailMock).toHaveBeenCalledTimes(0);
  });

  it("does not send email when there are no changes (no createPendingChange call)", () => {
    expect(sendEmailMock).toHaveBeenCalledTimes(0);
  });
});
