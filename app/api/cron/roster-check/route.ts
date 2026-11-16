/**
 * POST /api/cron/roster-check
 *
 * Scheduled daily roster change detection. Protected by CRON_SECRET env var
 * and/or the x-vercel-cron header (Vercel Cron sends this on scheduled
 * invocations). Server-only; runs the change-detection service and applies
 * auto-applicable changes.
 *
 * Never sends email merely because a check completed. Email is sent only
 * when a NEW change requires admin approval (handled in the roster-changes
 * service).
 */

import { NextResponse, type NextRequest } from "next/server";
import { createServiceSupabaseClient } from "@/lib/supabase/server";
import { checkRosterChanges } from "@/services/roster/check";
import { logger } from "@/lib/logging";
import { getEnv } from "@/lib/env";
import { rateLimit } from "@/lib/rateLimit";

const CRON_LIMIT = { limit: 5, windowMs: 60 * 60 * 1000 }; // 5 per hour

export async function POST(request: NextRequest) {
  const isProd = process.env.NODE_ENV === "production";

  try {
    // Rate limit by IP
    const ip = request.headers.get("x-forwarded-for") || "unknown";
    const rl = rateLimit({ key: `cron:roster-check:${ip}`, ...CRON_LIMIT });
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many requests." }, { status: 429 });
    }

    // Authorization: Vercel Cron header or CRON_SECRET bearer token.
    const cronSecret = getEnv().CRON_SECRET;
    const vercelCron = request.headers.get("x-vercel-cron");
    const authHeader = request.headers.get("authorization") || "";
    const bearerToken = authHeader.replace(/^Bearer\s+/, "");

    const isAuthorized =
      vercelCron === "1" ||
      (cronSecret && bearerToken && bearerToken === cronSecret);

    if (!isAuthorized) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const supabase = createServiceSupabaseClient();

    // Get the active cycle (120th Congress, effective 2027-01-03).
    const { data: cycle } = await supabase
      .from("congress_cycles")
      .select("id, status")
      .eq("congress_number", 120)
      .eq("status", "active")
      .single();

    if (!cycle) {
      logger({
        level: "warn",
        message: "[cron] no active 120th Congress cycle found",
        service: "twiddl535",
      });
      return NextResponse.json({
        status: "no_active_cycle",
        checked_at: new Date().toISOString(),
      });
    }

    const { plan, verification } = await checkRosterChanges({
      supabase,
      cycleId: cycle.id,
    });

    // Auto-applicable changes (routine verified additions) are applied
    // through the admin approval flow (createPendingChange with autoApply).
    // The cron check only proposes changes and records verification; it does
    // not auto-apply to avoid accidental data loss.

    logger({
      level: "info",
      message: "[cron] roster check complete",
      service: "twiddl535",
      cycle_id: cycle.id,
      status: verification.status,
      actions: plan.actions.length,
    });

    return NextResponse.json({
      status: verification.status,
      checked_at: verification.checkedAt,
      sources_checked: verification.sourcesChecked,
      summary: verification.summary,
      actions: plan.actions.length,
    });
  } catch (err) {
    logger({
      level: "error",
      message: "[cron] roster check failed",
      service: "twiddl535",
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json(
      { error: isProd ? "Internal server error" : (err as Error).message },
      { status: 500 }
    );
  }
}
