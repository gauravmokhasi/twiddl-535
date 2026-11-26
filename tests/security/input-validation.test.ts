import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const ROUTES_DIR = path.resolve(__dirname, "../../app/api");

const routeFiles = [
  path.join(ROUTES_DIR, "game/guess/route.ts"),
  path.join(ROUTES_DIR, "game/archive/route.ts"),
  path.join(ROUTES_DIR, "game/share/route.ts"),
  path.join(ROUTES_DIR, "admin/roster/approve/route.ts"),
  path.join(ROUTES_DIR, "admin/roster/reject/route.ts"),
  path.join(ROUTES_DIR, "admin/cycle/create/route.ts"),
  path.join(ROUTES_DIR, "cron/roster-check/route.ts"),
  path.join(ROUTES_DIR, "guest/transfer/route.ts"),
  path.join(ROUTES_DIR, "profile/display-name/route.ts"),
];

const bodyRoutes = routeFiles.filter((f) => {
  try {
    const content = fs.readFileSync(f, "utf-8");
    return content.includes("await request.json()");
  } catch {
    return false;
  }
});

describe("input validation on mutating routes with request bodies", () => {
  it("should discover routes with request bodies", () => {
    expect(bodyRoutes.length).toBeGreaterThan(0);
  });

  for (const file of bodyRoutes) {
    const relativePath = path.relative(ROUTES_DIR, file) as string;
    const content = fs.readFileSync(file, "utf-8");

    describe(`route: ${relativePath}`, () => {
      it("should exist", () => {
        expect(fs.existsSync(file)).toBe(true);
      });

      it("should parse request body", () => {
        expect(content).toContain("await request.json()");
      });

      it("should validate required fields", () => {
        const hasValidation =
          content.includes("if (!") ||
          content.includes("safeParse(") ||
          content.includes(".safeParse") ||
          content.includes("z.") ||
          content.includes("typeof ") ||
          content.includes("=== undefined") ||
          content.includes("== null") ||
          content.includes("validateDisplayName");
        expect(hasValidation).toBe(true);
      });

      it("should return 400 for invalid input", () => {
        expect(
          content.includes("status: 400") || content.includes("status = 400")
        ).toBe(true);
      });

      it("should not use eval", () => {
        expect(content).not.toMatch(/\beval\(/);
      });
    });
  }
});

describe("Zod schema usage", () => {
  const cycleCreatePath = path.resolve(
    __dirname,
    "../../app/api/admin/cycle/create/route.ts"
  );
  const cycleContent = fs.readFileSync(cycleCreatePath, "utf-8");

  it("cycle create route should use Zod schema", () => {
    expect(cycleContent).toContain("z.object");
    expect(cycleContent).toContain("safeParse");
  });

  const profilePath = path.resolve(
    __dirname,
    "../../app/api/profile/display-name/route.ts"
  );
  const profileContent = fs.readFileSync(profilePath, "utf-8");

  it("profile route should use validateDisplayName", () => {
    expect(profileContent).toContain("validateDisplayName");
  });
});
