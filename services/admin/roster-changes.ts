/**
 * Admin roster-change approval — server-only.
 *
 * Handles the pending-change queue: approve, reject, and auto-apply of
 * roster changes produced by the daily change-detection check.
 *
 * Email rules (strict):
 *   - Send a Brevo email ONLY when a NEW change is created as 'pending'
 *     and requires admin review (autoApply === false).
 *   - Do NOT send email when there are no changes.
 *   - Do NOT send email when a routine verified update is applied
 *     automatically (autoApply === true).
 *   - Do NOT send email merely because a scheduled check completed.
 *   - Do NOT send repeated emails for the same pending item
 *     (tracked via pending_roster_changes.email_sent).
 *   - Approve/reject actions themselves never send email.
 *
 * Every decision is recorded in admin_audit_events (immutable audit trail).
 */

import { createServiceSupabaseClient } from "@/lib/supabase/server";
import { logger } from "@/lib/logging";
import { sendEmail } from "@/lib/email/brevo";
import { isAdmin } from "./admin";
import { addConfirmedToCycle } from "@/services/roster/cycle";

const ADMIN_REVIEW_URL = (process.env.NEXT_PUBLIC_SITE_URL || "") + "/admin/roster";

/**
 * List all pending roster changes with politician and source details.
 * Requires admin authorization.
 */
export async function getPendingChanges({
  supabase,
  userId,
}: {
  supabase: ReturnType<typeof createServiceSupabaseClient>;
  userId: string;
}): Promise<Array<any>> {
  await isAdmin(userId);

  const { data, error } = await supabase
    .from("pending_roster_changes")
    .select(
      "*, politicians(id, name, state, chamber), congress_cycles(congress_number)"
    )
    .eq("status", "pending")
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch pending changes: ${error.message}`);
  }

  return (data ?? []).map((row: any) => ({
    id: row.id,
    change_type: row.change_type,
    politician_id: row.politician_id,
    politician_name: row.politicians?.[0]?.name ?? null,
    politician_state: row.politicians?.[0]?.state ?? null,
    politician_chamber: row.politicians?.[0]?.chamber ?? null,
    congress_number: row.congress_cycles?.[0]?.congress_number ?? null,
    reason: row.reason,
    status: row.status,
    evidence_url: row.evidence_url,
    created_at: row.created_at,
    email_sent: row.email_sent,
  }));
}

/**
 * Create a pending roster change record. Sends an admin approval email
 * only when the change requires review (autoApply === false) and no email
 * has been sent for it yet.
 */
export async function createPendingChange({
  supabase,
  changeType,
  politicianId,
  cycleId,
  sourceId,
  reason,
  evidenceUrl,
  autoApply,
  actorUserId,
}: {
  supabase: ReturnType<typeof createServiceSupabaseClient>;
  changeType: "add" | "remove" | "reactivate" | "correct";
  politicianId: string;
  cycleId?: string;
  sourceId?: string;
  reason: string;
  evidenceUrl?: string;
  autoApply: boolean;
  actorUserId: string;
}): Promise<{ id: string; emailSent: boolean }> {
  await isAdmin(actorUserId);

  const status = autoApply ? "applied" : "pending";

  const { data, error } = await supabase
    .from("pending_roster_changes")
    .insert({
      change_type: changeType,
      politician_id: politicianId,
      congress_cycle_id: cycleId ?? null,
      source_id: sourceId ?? null,
      reason,
      evidence_url: evidenceUrl ?? null,
      status,
      email_sent: false,
    })
    .select("id")
    .single();

  if (error || !data) {
    throw new Error(`Failed to create pending change: ${error?.message ?? "unknown"}`);
  }

  // Record audit event.
  await recordAudit({
    supabase,
    actorUserId,
    action: `roster_change_${status}`,
    targetTable: "pending_roster_changes",
    targetId: data.id,
    after: { change_type: changeType, politician_id: politicianId, status, autoApply },
  });

  let emailSent = false;

  // Send email ONLY when a new change requires admin review and hasn't been emailed.
  if (!autoApply) {
    emailSent = await sendAdminApprovalEmail({
      supabase,
      pendingChangeId: data.id,
      politicianId,
      reason,
      evidenceUrl,
    });
  }

  return { id: data.id, emailSent };
}

/**
 * Approve a pending roster change (admin action). Applies the change to the
 * roster if applicable, marks it 'approved', records audit. Never sends
 * email (email was already sent when the change was created as pending).
 */
export async function approveChange({
  supabase,
  changeId,
  actorUserId,
}: {
  supabase: ReturnType<typeof createServiceSupabaseClient>;
  changeId: string;
  actorUserId: string;
}): Promise<void> {
  await isAdmin(actorUserId);

  const { data: change, error: fetchError } = await supabase
    .from("pending_roster_changes")
    .select("*")
    .eq("id", changeId)
    .eq("status", "pending")
    .single();

  if (fetchError || !change) {
    throw new Error("Pending change not found or already resolved.");
  }

  let applied = false;

  if (change.change_type === "add" && change.congress_cycle_id) {
    const result = await addConfirmedToCycle({
      supabase,
      cycleId: change.congress_cycle_id,
      politicianIds: [change.politician_id],
      sourceId: change.source_id ?? "",
    });
    applied = result.addedToEligible > 0;
  } else if (change.change_type === "remove") {
    const { data: queueRows } = await supabase
      .from("unpublished_queue")
      .select("politician_id, status")
      .eq("politician_id", change.politician_id)
      .eq("status", "pending");

    const { data: published } = await supabase
      .from("daily_puzzles")
      .select("id")
      .eq("politician_id", change.politician_id)
      .limit(1);

    if (queueRows?.length && !published?.length) {
      await supabase
        .from("unpublished_queue")
        .update({ status: "removed" })
        .eq("politician_id", change.politician_id)
        .eq("status", "pending");
      applied = true;
    }
  }

  const { error: updateError } = await supabase
    .from("pending_roster_changes")
    .update({
      status: "approved",
      resolved_at: new Date().toISOString(),
      resolved_by: actorUserId,
    })
    .eq("id", changeId);

  if (updateError) {
    throw new Error(`Failed to approve change: ${updateError.message}`);
  }

  await recordAudit({
    supabase,
    actorUserId,
    action: "roster_change_approved",
    targetTable: "pending_roster_changes",
    targetId: changeId,
    before: { status: "pending", change_type: change.change_type },
    after: { status: "approved", applied },
  });

  logger({
    level: "info",
    message: "[admin] roster change approved",
    service: "twiddl535",
    change_id: changeId,
    actor_user_id: actorUserId,
    applied,
  });
}

/**
 * Reject a pending roster change (admin action). Marks 'rejected', records
 * audit. No email sent.
 */
export async function rejectChange({
  supabase,
  changeId,
  actorUserId,
}: {
  supabase: ReturnType<typeof createServiceSupabaseClient>;
  changeId: string;
  actorUserId: string;
}): Promise<void> {
  await isAdmin(actorUserId);

  const { data: change, error: fetchError } = await supabase
    .from("pending_roster_changes")
    .select("*")
    .eq("id", changeId)
    .eq("status", "pending")
    .single();

  if (fetchError || !change) {
    throw new Error("Pending change not found or already resolved.");
  }

  const { error: updateError } = await supabase
    .from("pending_roster_changes")
    .update({
      status: "rejected",
      resolved_at: new Date().toISOString(),
      resolved_by: actorUserId,
    })
    .eq("id", changeId);

  if (updateError) {
    throw new Error(`Failed to reject change: ${updateError.message}`);
  }

  await recordAudit({
    supabase,
    actorUserId,
    action: "roster_change_rejected",
    targetTable: "pending_roster_changes",
    targetId: changeId,
    before: { status: "pending", change_type: change.change_type },
    after: { status: "rejected" },
  });

  logger({
    level: "info",
    message: "[admin] roster change rejected",
    service: "twiddl535",
    change_id: changeId,
    actor_user_id: actorUserId,
  });
}

/**
 * Send an admin approval email (Brevo). Only called once per pending item.
 * Returns true if sent, false if skipped (already sent or not configured).
 */
async function sendAdminApprovalEmail({
  supabase,
  pendingChangeId,
  politicianId,
  reason,
  evidenceUrl,
}: {
  supabase: ReturnType<typeof createServiceSupabaseClient>;
  pendingChangeId: string;
  politicianId: string;
  reason: string;
  evidenceUrl?: string;
}): Promise<boolean> {
  // Idempotency: check if email already sent for this item.
  const { data: existing } = await supabase
    .from("pending_roster_changes")
    .select("email_sent")
    .eq("id", pendingChangeId)
    .single();

  if (existing?.email_sent) {
    return false; // already sent, no repeat
  }

  let politicianName = "a politician";
  const { data: pol } = await supabase
    .from("politicians")
    .select("name")
    .eq("id", politicianId)
    .single();
  if (pol?.name) politicianName = pol.name;

  const to = process.env.ADMIN_NOTIFICATION_EMAIL || process.env.ADMIN_BOOTSTRAP_EMAIL;

  if (!to) {
    logger({
      level: "warn",
      message: "[admin] no notification email configured; skipping approval email",
      service: "twiddl535",
      pending_change_id: pendingChangeId,
    });
    return false;
  }

  const reviewLink = `${ADMIN_REVIEW_URL}?change=${pendingChangeId}`;

  try {
    await sendEmail({
      to,
      subject: `Twiddl535: New roster change awaiting review — ${politicianName}`,
      text: `
A new roster change requires your review.

Politician: ${politicianName}
Proposed action: ${reason}
Source evidence: ${evidenceUrl ?? "none provided"}

Review it here: ${reviewLink}

This email was sent because a new change requires admin approval. No further
emails will be sent for this item until you act on it.
      `.trim(),
    });

    // Mark email sent to prevent repeats.
    await supabase
      .from("pending_roster_changes")
      .update({ email_sent: true })
      .eq("id", pendingChangeId);

    logger({
      level: "info",
      message: "[admin] approval email sent",
      service: "twiddl535",
      pending_change_id: pendingChangeId,
      recipient_domain: to.split("@").pop() ?? "unknown",
    });

    return true;
  } catch (err) {
    // Email failure must NOT block the pending item; it stays visible in the
    // dashboard. Log and return false.
    logger({
      level: "error",
      message: "[admin] approval email send failed",
      service: "twiddl535",
      pending_change_id: pendingChangeId,
      error: err instanceof Error ? err.message : String(err),
    });
    return false;
  }
}

/**
 * Record an admin audit event.
 */
async function recordAudit({
  supabase,
  actorUserId,
  action,
  targetTable,
  targetId,
  before,
  after,
}: {
  supabase: ReturnType<typeof createServiceSupabaseClient>;
  actorUserId: string;
  action: string;
  targetTable: string;
  targetId?: string;
  before?: unknown;
  after?: unknown;
}): Promise<void> {
  const { error } = await supabase.from("admin_audit_events").insert({
    actor_user_id: actorUserId,
    action,
    target_table: targetTable,
    target_id: targetId ?? null,
    before: before ?? null,
    after: after ?? null,
  });

  if (error) {
    logger({
      level: "error",
      message: "[admin] failed to record audit event",
      service: "twiddl535",
      action,
      error: error.message,
    });
  }
}
