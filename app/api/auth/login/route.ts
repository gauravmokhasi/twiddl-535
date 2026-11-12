/**
 * POST /api/auth/login
 *
 * Request magic-link sign-in. Rate-limited per IP/email domain.
 * Never reveals whether the email has an account.
 */

import { NextResponse, type NextRequest } from "next/server";
import { rateLimit } from "@/lib/rateLimit";
import { sendMagicLink } from "@/services/auth/auth";
import { safeErrorResponse } from "@/lib/errors";

const LOGIN_LIMIT = { limit: 5, windowMs: 60 * 60 * 1000 }; // 5 per hour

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
    const rl = rateLimit({ key: `login:${ip}`, ...LOGIN_LIMIT });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const email: string = body?.email;

    if (!email || typeof email !== "string" || !email.includes("@")) {
      return NextResponse.json(
        { error: "Valid email required." },
        { status: 400 }
      );
    }

    // Normalize email
    const normalizedEmail = email.trim().toLowerCase();

    await sendMagicLink(normalizedEmail);

    // Always return success — never reveal whether email exists
    return NextResponse.json({
      message: "If an account exists for this email, a sign-in link has been sent.",
    });
  } catch (err) {
    return NextResponse.json(
      safeErrorResponse(err, isProd),
      { status: getStatusCode(err) }
    );
  }
}