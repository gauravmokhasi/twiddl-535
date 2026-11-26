import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

/**
 * Route authorization tests — structural analysis.
 *
 * Critical security checks on API route source code:
 *   - No service-role key exposure in any route handler
 *   - Non-public routes have some form of authentication
 *   - Admin routes have admin authorization
 *   - Error handling exists (no stack trace leaks)
 *   - No secret logging patterns
 *
 * Integration tests against a live database should be added later.
 */

const ROUTES_DIR = path.resolve(__dirname, "../../app/api");

const ROUTE_FILES: Array<{ relative: string; absolute: string }> = [
  { relative: "auth/login/route.ts", absolute: "" },
  { relative: "auth/callback/route.ts", absolute: "" },
  { relative: "auth/logout/route.ts", absolute: "" },
  { relative: "game/autocomplete/route.ts", absolute: "" },
  { relative: "game/finalize/route.ts", absolute: "" },
  { relative: "game/guess/route.ts", absolute: "" },
  { relative: "game/puzzle/route.ts", absolute: "" },
  { relative: "game/share/route.ts", absolute: "" },
  { relative: "game/archive/route.ts", absolute: "" },
  { relative: "guest/session/route.ts", absolute: "" },
  { relative: "guest/transfer/route.ts", absolute: "" },
  { relative: "health/route.ts", absolute: "" },
  { relative: "profile/display-name/route.ts", absolute: "" },
  { relative: "streaks/route.ts", absolute: "" },
  { relative: "history/daily/route.ts", absolute: "" },
  { relative: "history/archive/route.ts", absolute: "" },
  { relative: "admin/roster/approve/route.ts", absolute: "" },
  { relative: "admin/roster/reject/route.ts", absolute: "" },
  { relative: "admin/roster/pending/route.ts", absolute: "" },
  { relative: "admin/roster/preview/route.ts", absolute: "" },
  { relative: "admin/cycle/create/route.ts", absolute: "" },
  { relative: "cron/roster-check/route.ts", absolute: "" },
];

for (const route of ROUTE_FILES) {
  route.absolute = path.join(ROUTES_DIR, route.relative);
}

function readFileSafe(filePath: string): string {
  try {
    return fs.readFileSync(filePath, "utf-8");
  } catch {
    return "";
  }
}

// Routes that don't require authentication (public read-only or auth entry points)
const PUBLIC_ROUTES = [
  "game/puzzle",
  "game/autocomplete",
  "health",
  "auth/login",
  "auth/callback",
  "auth/logout",
  "guest/session",
];

// Routes that require admin authorization
const ADMIN_ROUTES = ["/admin/", "/cron/"];

function isPublicRoute(relativePath: string): boolean {
  return PUBLIC_ROUTES.some((p) => relativePath.includes(p));
}

function isAdminRoute(relativePath: string): boolean {
  return ADMIN_ROUTES.some((p) => relativePath.includes(p));
}

describe("route authorization", () => {
  it("should discover route files", () => {
    expect(ROUTE_FILES.length).toBeGreaterThan(0);
  });

  for (const route of ROUTE_FILES) {
    const { relative, absolute } = route;
    const content = readFileSafe(absolute);

    describe(`route: ${relative}`, () => {
      it("should exist and be readable", () => {
        expect(fs.existsSync(absolute)).toBe(true);
        expect(content.length).toBeGreaterThan(0);
      });

      it("should not reference SUPABASE_SERVICE_ROLE_KEY", () => {
        expect(content).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
      });

      if (!isPublicRoute(relative) && !relative.includes("cron/")) {
        it("should have some form of authentication (getCurrentUser or validateGuestSession)", () => {
          const hasAuth =
            content.includes("getCurrentUser") ||
            content.includes("validateGuestSession");
          expect(hasAuth).toBe(true);
        });
      }

      if (isAdminRoute(relative)) {
        it("should import admin authorization (isAdmin or requireAdmin)", () => {
          expect(
            content.includes("isAdmin") || content.includes("requireAdmin")
          ).toBe(true);
        });
      }

      if (relative !== "health/route.ts") {
        it("should handle errors safely (no stack trace leaks)", () => {
        const hasSafeErrorResponse = content.includes("safeErrorResponse");
        const hasSimpleErrorReturn =
          content.includes('{ error: ') ||
          content.includes('{error:') ||
          content.includes("error: err.message");
        const hasErrorRedirect = content.includes("redirect(");
        expect(
          hasSafeErrorResponse || hasSimpleErrorReturn || hasErrorRedirect
        ).toBe(true);
        });
      }

      it("should not log raw tokens or secrets", () => {
        const sensitiveLogs = content.match(
          /logger\(.*\.(token|secret|password|apiKey|apikey|credential)/gi
        );
        expect(sensitiveLogs).toBeNull();
      });
    });
  }
});

describe("public route safety", () => {
  const publicRoutes = [
    "app/api/game/puzzle/route.ts",
    "app/api/game/autocomplete/route.ts",
    "app/api/health/route.ts",
  ];

  for (const rel of publicRoutes) {
    const filePath = path.resolve(__dirname, "../../", rel);
    const content = readFileSafe(filePath);

    describe(`route: ${rel}`, () => {
      it("should exist", () => {
        expect(fs.existsSync(filePath)).toBe(true);
      });

      it("should not return politician_id in public response body", () => {
        const returnsAnswer =
          content.includes(".politician_id") ||
          content.includes("puzzleData.politician_id");
        if (rel.includes("/game/puzzle/")) {
          expect(returnsAnswer).toBe(false);
        }
      });

      it("should not return unpublished_queue data", () => {
        expect(content).not.toContain("unpublished_queue");
      });

      it("should not expose service-role key", () => {
        expect(content).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
      });
    });
  }
});
