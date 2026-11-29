import { NextResponse, type NextRequest } from "next/server";
import { startSpeedrunRun } from "@/services/speedrun/engine";
import { getCurrentUser } from "@/services/auth/auth";
import { getGuestCredentialFromRequest, validateGuestSession } from "@/services/guest/guest";
import { rateLimit } from "@/lib/rateLimit";
import { safeErrorResponse } from "@/lib/errors";

const LIMIT = { limit: 10, windowMs: 60 * 60 * 1000 };

export async function POST(request: NextRequest) {
  const isProd = process.env.NODE_ENV === "production";
  try {
    const ip = request.headers.get("x-forwarded-for") || "unknown";
    const rl = rateLimit({ key: `speedrun:start:${ip}`, ...LIMIT });
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many requests." }, { status: 429 });
    }

    const user = await getCurrentUser();
    let guestSessionId: string | null = null;

    if (!user) {
      const credential = getGuestCredentialFromRequest(request.headers);
      if (!credential) {
        return NextResponse.json({ error: "No session." }, { status: 401 });
      }
      const session = await validateGuestSession(credential);
      if (!session) {
        return NextResponse.json({ error: "Invalid session." }, { status: 401 });
      }
      guestSessionId = session.id;
    }

    const result = await startSpeedrunRun({
      userId: user?.id,
      guestSessionId: guestSessionId ?? undefined,
    });

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      safeErrorResponse(err, isProd),
      { status: err instanceof Error && "statusCode" in err ? (err as { statusCode: number }).statusCode : 500 }
    );
  }
}
