/**
 * POST /api/guest/session
 *
 * Create a new guest session. Issues an unguessable credential,
 * stores only its hash, and sets an HttpOnly Secure SameSite cookie.
 * Guest play requires no account.
 */

import { NextResponse, type NextRequest } from "next/server";
import { createGuestSession, setGuestCookie } from "@/services/guest/guest";
import { rateLimit } from "@/lib/rateLimit";
import { safeErrorResponse } from "@/lib/errors";

const GUEST_LIMIT = { limit: 10, windowMs: 60 * 60 * 1000 }; // 10 per hour per IP

function getStatusCode(err: unknown): number {
  if (err instanceof Error && "statusCode" in err) {
    return (err as { statusCode: number }).statusCode;
  }
  return 500;
}

export async function POST(request: NextRequest) {
  const isProd = process.env.NODE_ENV === "production";

  try {
    // Rate limit by IP
    const ip = request.headers.get("x-forwarded-for") || "unknown";
    const rl = rateLimit({ key: `guest:${ip}`, ...GUEST_LIMIT });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429 }
      );
    }

    const { credential, sessionId } = await createGuestSession();

    const response = NextResponse.json({
      message: "Guest session created.",
      session_id: sessionId,
    });

    setGuestCookie(credential, response);

    return response;
  } catch (err) {
    return NextResponse.json(
      safeErrorResponse(err, isProd),
      { status: getStatusCode(err) }
    );
  }
}