/**
 * POST /api/admin/roster/approve
 *
 * Approve a pending roster change. Requires admin session.
 */

import { NextResponse, type NextRequest } from "next/server";
import { createServiceSupabaseClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/services/auth/auth";
import { approveChange } from "@/services/admin/roster-changes";
import { rateLimit } from "@/lib/rateLimit";
import { safeErrorResponse } from "@/lib/errors";

const LIMIT = { limit: 30, windowMs: 60 * 60 * 1000 };

export async function POST(request: NextRequest) {
  const isProd = process.env.NODE_ENV === "production";

  try {
    const ip = request.headers.get("x-forwarded-for") || "unknown";
    const rl = rateLimit({ key: `admin:roster:approve:${ip}`, ...LIMIT });
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many requests." }, { status: 429 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const body = await request.json();
    const changeId: string = body?.change_id;

    if (!changeId || typeof changeId !== "string") {
      return NextResponse.json({ error: "change_id required." }, { status: 400 });
    }

    const supabase = createServiceSupabaseClient();
    await approveChange({ supabase, changeId, actorUserId: user.id });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      safeErrorResponse(err, isProd),
      { status: err instanceof Error && "statusCode" in err ? (err as { statusCode: number }).statusCode : 500 }
    );
  }
}
