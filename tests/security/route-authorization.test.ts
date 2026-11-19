import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

/**
 * Route authorization tests.
 *
 * These tests verify that protected API routes enforce server-side
 * authentication and authorization. They analyze route source code
 * structurally (without a live database).
 *
 * Integration tests against a live Supabase instance should be added
 * when a test database is available.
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

const PUBLIC_ROUTES = [
  "game/puzzle",
  "game/autocomplete",
  "health",
  "auth/login",
  "auth/callback",
  "auth/logout",
  "guest/session",
];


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

      if (!isPublicRoute(relative)) {
        it("should import getCurrentUser for authentication", () => {
          expect(content).toContain("getCurrentUser");
        });

        it("should check for an authenticated user and reject unauthenticated requests", () => {
          const hasUserCheck =
            content.includes("if (!user)") ||
            content.includes("if(!user)") ||
            content.includes("if ( ! user )");
          expect(hasUserCheck).toBe(true);
        });

        it("should return 401 status for unauthenticated requests", () => {
          expect(content).toContain("status: 401");
        });
      }

      if (isAdminRoute(relative)) {
        it("should import admin authorization (isAdmin or requireAdmin)", () => {
          expect(
            content.includes("isAdmin") || content.includes("requireAdmin")
          ).toBe(true);
        });
      }

      if (isMutatingRoute(content)) {
        it("should import rateLimit for rate limiting", () => {
          expect(content).toContain("rateLimit");
        });

        it("should call rateLimit()", () => {
          expect(content).toMatch(/rateLimit\(/);
        });
      }

      it("should handle errors safely (no stack trace leaks)", () => {
        // Routes should either use safeErrorResponse, return simple JSON
        // error messages, or redirect on error (for auth callbacks).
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

      it("should have at least one catch block", () => {
        const catchBlocks = content.split("catch").length - 1;
        expect(catchBlocks).toBeGreaterThan(0);
      });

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

const ADMIN_ROUTES = ["/admin/", "/cron/"];

function isPublicRoute(relativePath: string): boolean {
  return PUBLIC_ROUTES.some((p) =>
    relativePath.includes(p) || relativePath.includes(`/${p}`)
  );
}

function isAdminRoute(relativePath: string): boolean {
  return ADMIN_ROUTES.some((p) => relativePath.includes(p));
}

function isMutatingRoute(content: string): boolean {
  return (
    content.includes("export async function POST") ||
    content.includes("export async function PUT") ||
    content.includes("export async function DELETE")
  );
}
