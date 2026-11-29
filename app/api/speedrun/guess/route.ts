import { NextResponse, type NextRequest } from "next/server";
import { submitSpeedrunGuess } from "@/services/speedrun/engine";
import { getCurrentUser } from "@/services/auth/auth";
import { getGuestCredentialFromRequest, validateGuestSession } from "@/services/guest/guest";
import { rateLimit } from "@/lib/rateLimit";
import { safeErrorResponse } from "@/lib/errors";

const LIMIT = { limit: 30, windowMs: 60 * 60 * 1000 };

export async function POST(request: NextRequest) {
  const isProd = process.env.NODE_ENV === "production";
  try {
    const ip = request.headers.get("x-forwarded-for") || "unknown";
    const rl = rateLimit({ key: `speedrun:guess:${ip}`, ...LIMIT });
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

    const body = await request.json();
    const { run_id, politician_id } = body;

    if (!run_id || !politician_id) {
      return NextResponse.json({ error: "run_id and politician_id required." }, { status: 400 });
    }

    const result = await submitSpeedrunGuess({
      runId: run_id,
      politicianId: politician_id,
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
