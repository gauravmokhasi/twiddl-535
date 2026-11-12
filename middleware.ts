import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getAuthCallbackAllowlist } from "@/lib/env";

/**
 * Next.js middleware.
 *
 * - Sets secure baseline headers (CSP, HSTS, X-Frame-Options, etc.)
 * - Enforces HTTPS in production
 * - Validates auth callback URLs against an allowlist
 * - Protects admin routes (redirects unauthenticated to login)
 * - Never puts secrets in headers or response body
 */

const SECURE_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

// Restrictive CSP: only allow scripts/styles from self and trusted CDNs.
// Adjust as needed when adding third-party scripts.
const CSP =
  "default-src 'self'; " +
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'; " +
  "style-src 'self' 'unsafe-inline'; " +
  "img-src 'self' data: https:; " +
  "connect-src 'self' https:; " +
  "font-src 'self'; " +
  "object-src 'none'; " +
  "base-uri 'self'; " +
  "form-action 'self';";

const allowlist = getAuthCallbackAllowlist();

// Admin-protected path prefixes
const ADMIN_PATHS = ["/admin"];

export function middleware(request: NextRequest) {
  const response = NextResponse.next();

  // Apply secure headers to all responses
  Object.entries(SECURE_HEADERS).forEach(([key, value]) => {
    response.headers.set(key, value);
  });
  response.headers.set("Content-Security-Policy", CSP);

  // Enforce HTTPS in production (HSTS)
  if (process.env.NODE_ENV === "production") {
    response.headers.set(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains; preload"
    );
  }

  const { pathname } = request.nextUrl;

  // --- Auth callback allowlist validation ---
  if (pathname.startsWith("/auth/callback")) {
    const callbackUrl = request.nextUrl.searchParams.get("callback_url") || "";
    const nextUrl = request.nextUrl.searchParams.get("next") || "";

    const isAllowed =
      allowlist.length === 0 ||
      allowlist.some((u: string) => callbackUrl.startsWith(u) || nextUrl.startsWith(u));

    if (!isAllowed) {
      return NextResponse.redirect(
        new URL("/auth/error?reason=invalid_callback", request.url)
      );
    }
  }

  // --- Admin route protection ---
  if (ADMIN_PATHS.some((p) => pathname.startsWith(p))) {
    // Check for Supabase auth session cookie
    const supabaseAuthCookie = request.cookies.get("sb-access-token")?.value;
    if (!supabaseAuthCookie) {
      return NextResponse.redirect(
        new URL("/auth/login?next=" + pathname, request.url)
      );
    }
    // Full admin authorization (admin_memberships check) happens
    // server-side in route handlers, not in middleware.
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\..*$).*)",
  ],
};