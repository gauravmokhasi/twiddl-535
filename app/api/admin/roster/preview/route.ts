/**
 * GET /api/admin/roster/preview
 *
 * Admin preview of the next unpublished queue (names only — no future
 * schedule or answer revelation). Requires admin session.
 */

import { NextResponse, type NextRequest } from "next/server";
import { createServiceSupabaseClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/services/auth/auth";
import { previewUnpublishedQueue } from "@/services/roster/cycle";
import { rateLimit } from "@/lib/rateLimit";
import { safeErrorResponse } from "@/lib/errors";

const LIMIT = { limit: 30, windowMs: 60 * 60 * 1000 };

export async function GET(request: NextRequest) {
  const isProd = process.env.NODE_ENV === "production";

  try {
    const ip = request.headers.get("x-forwarded-for") || "unknown";
    const rl = rateLimit({ key: `admin:roster:preview:${ip}`, ...LIMIT });
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many requests." }, { status: 429 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const cycleId = searchParams.get("cycle_id") || "";

    if (!cycleId) {
      return NextResponse.json({ error: "cycle_id required." }, { status: 400 });
    }

    const supabase = createServiceSupabaseClient();
    const queue = await previewUnpublishedQueue({ supabase, cycleId, limit: 20 });

    return NextResponse.json({ queue });
  } catch (err) {
    return NextResponse.json(
      safeErrorResponse(err, isProd),
      { status: err instanceof Error && "statusCode" in err ? (err as { statusCode: number }).statusCode : 500 }
    );
  }
}
