/**
 * POST /api/admin/cycle/create
 *
 * Create a Congress cycle idempotently. Requires admin session.
 * Body: { congress_number, effective_date }
 */

import { NextResponse, type NextRequest } from "next/server";
import { createServiceSupabaseClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/services/auth/auth";
import { createCycle } from "@/services/roster/cycle";
import { rateLimit } from "@/lib/rateLimit";
import { safeErrorResponse } from "@/lib/errors";
import { z } from "zod";

const LIMIT = { limit: 10, windowMs: 60 * 60 * 1000 };

const CreateCycleSchema = z.object({
  congress_number: z.number().int().min(1),
  effective_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function POST(request: NextRequest) {
  const isProd = process.env.NODE_ENV === "production";

  try {
    const ip = request.headers.get("x-forwarded-for") || "unknown";
    const rl = rateLimit({ key: `admin:cycle:create:${ip}`, ...LIMIT });
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many requests." }, { status: 429 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const body = await request.json();
    const parsed = CreateCycleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }

    const supabase = createServiceSupabaseClient();
    const { cycle, created } = await createCycle({
      supabase,
      congressNumber: parsed.data.congress_number,
      effectiveDate: parsed.data.effective_date,
    });

    return NextResponse.json({ cycle, created });
  } catch (err) {
    return NextResponse.json(
      safeErrorResponse(err, isProd),
      { status: err instanceof Error && "statusCode" in err ? (err as { statusCode: number }).statusCode : 500 }
    );
  }
}
