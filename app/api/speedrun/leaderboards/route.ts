import { NextResponse, type NextRequest } from "next/server";
import { createServiceSupabaseClient } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/rateLimit";
import { safeErrorResponse } from "@/lib/errors";

const LIMIT = { limit: 30, windowMs: 60 * 60 * 1000 };
const MILESTONES = [10, 30, 60, 100];
const PERIODS = ["daily", "monthly", "alltime"];

export async function GET(request: NextRequest) {
  const isProd = process.env.NODE_ENV === "production";
  try {
    const ip = request.headers.get("x-forwarded-for") || "unknown";
    const rl = rateLimit({ key: `speedrun:leaderboards:${ip}`, ...LIMIT });
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many requests." }, { status: 429 });
    }

    const { searchParams } = new URL(request.url);
    const milestone = Number(searchParams.get("milestone") || "10");
    const period = searchParams.get("period") || "alltime";

    if (!MILESTONES.includes(milestone)) {
      return NextResponse.json({ error: "Invalid milestone." }, { status: 400 });
    }
    if (!PERIODS.includes(period)) {
      return NextResponse.json({ error: "Invalid period." }, { status: 400 });
    }

    const supabase = createServiceSupabaseClient();
    let query = supabase
      .from("speedrun_personal_bests")
      .select("best_time_seconds, achieved_at, user_id, guest_session_id")
      .eq("milestone_count", milestone)
      .order("best_time_seconds", { ascending: true })
      .limit(50);

    if (period === "daily") {
      const today = getTodayNewYorkDate();
      query = query.gte("achieved_at", `${today}T00:00:00Z`).lte("achieved_at", `${today}T23:59:59Z`);
    } else if (period === "monthly") {
      const today = new Date();
      const monthStart = new Date(today.getFullYear(), today.getMonth(), 1).toISOString();
      const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0).toISOString();
      query = query.gte("achieved_at", monthStart).lte("achieved_at", monthEnd);
    }

    const { data: rows, error } = await query;
    if (error) throw error;

    // Enrich with display names
    const enriched = await Promise.all(
      (rows ?? []).map(async (row: any) => {
        let displayName = "Guest";
        if (row.user_id) {
          const { data: prof } = await supabase
            .from("profiles")
            .select("display_name")
            .eq("id", row.user_id)
            .single();
          if (prof?.display_name) displayName = prof.display_name;
        }
        return {
          rank: 0, // filled below
          display_name: displayName,
          elapsed_seconds: row.best_time_seconds,
          achieved_at: row.achieved_at,
        };
      })
    );

    enriched.forEach((r, i) => (r.rank = i + 1));

    return NextResponse.json({
      milestone,
      period,
      leaderboard: enriched,
    });
  } catch (err) {
    return NextResponse.json(
      safeErrorResponse(err, isProd),
      { status: err instanceof Error && "statusCode" in err ? (err as { statusCode: number }).statusCode : 500 }
    );
  }
}

import { getTodayNewYorkDate } from "@/domain/puzzle";
