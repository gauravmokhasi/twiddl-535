import { NextResponse } from "next/server";

/**
 * Safe health-check endpoint.
 *
 * Returns only basic service status. Reveals NO secrets, no internal
 * configuration, no environment variables, no database details.
 */
export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "twiddl535",
    timestamp: new Date().toISOString(),
  });
}