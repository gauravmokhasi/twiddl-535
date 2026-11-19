/**
 * POST /api/guest/transfer — Transfer guest history to a registered account.
 * Requires explicit consent and a valid guest session credential.
 * Requires an authenticated session (the receiving account).
 */

import { NextResponse, type NextRequest } from "next/server";
import { createServiceSupabaseClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/services/auth/auth";
import { transferGuestHistory } from "@/services/transfer";
import { rateLimit } from "@/lib/rateLimit";
import { safeErrorResponse } from "@/lib/errors";
import { captureEvent, PostHogEvents } from "@/services/posthog";

const LIMIT = { limit: 5, windowMs: 60 * 60 * 1000 };

export async function POST(request: NextRequest) {
  const isProd = process.env.NODE_ENV === "production";

  try {
    const ip = request.headers.get("x-forwarded-for") || "unknown";
    const rl = rateLimit({ key: `guest:transfer:${ip}`, ...LIMIT });
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many requests." }, { status: 429 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const body = await request.json();
    const { guest_credential, consent } = body;

    if (!guest_credential || typeof guest_credential !== "string") {
      return NextResponse.json({ error: "Guest credential required." }, { status: 400 });
    }

    if (consent !== true) {
      return NextResponse.json({ error: "Explicit consent required." }, { status: 400 });
    }

    const supabase = createServiceSupabaseClient();
    const result = await transferGuestHistory({
      supabase,
      userId: user.id,
      guestCredential: guest_credential,
      consent: true,
    });

    // Privacy-conscious analytics: record transfer count only.
    await captureEvent({
      event: PostHogEvents.GUEST_TRANSFERRED,
      properties: { transferred: result.transferred, skipped: result.skipped },
      distinctId: user.id,
    });

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      safeErrorResponse(err, isProd),
      { status: err instanceof Error && "statusCode" in err ? (err as { statusCode: number }).statusCode : 500 }
    );
  }
}
