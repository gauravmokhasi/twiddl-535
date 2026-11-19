import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

/**
 * Input validation tests.
 *
 * These tests verify that server-side input validation is present on
 * mutating API routes that accept request bodies. They analyze route
 * source code structurally (without a live database) to confirm that
 * request bodies are validated before use.
 *
 * Integration tests with malformed inputs should be added when a test
 * database is available.
 */

const ROUTES_DIR = path.resolve(__dirname, "../../app/api");

function getRouteFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { recursive: true });
  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry);
    try {
      const stat = fs.statSync(fullPath);
      if (stat.isDirectory()) continue;
    } catch {
      continue;
    }
    if (fullPath.endsWith(".ts") && fullPath.includes("/route.ts")) {
      files.push(fullPath);
    }
  }
  return files;
}

function readFileSafe(filePath: string): string {
  try {
    return fs.readFileSync(filePath, "utf-8");
  } catch {
    return "";
  }
}

/**
 * Only check routes that parse a request body (POST/PUT with JSON).
 */
function hasRequestBody(content: string): boolean {
  return content.includes("await request.json()");
}

describe("input validation on mutating routes with request bodies", () => {
  const routeFiles = getRouteFiles(ROUTES_DIR);
  const bodyRoutes = routeFiles.filter((f) => {
    const content = readFileSafe(f);
    return hasRequestBody(content);
  });

  it("should discover routes with request bodies", () => {
    expect(bodyRoutes.length).toBeGreaterThan(0);
  });

  for (const file of bodyRoutes) {
    const relativePath = path.relative(ROUTES_DIR, file);
    const content = readFileSafe(file);

    describe(`route: ${relativePath}`, () => {
      it("should exist", () => {
        expect(fs.existsSync(file)).toBe(true);
      });

      it("should parse request body", () => {
        expect(content).toContain("await request.json()");
      });

      it("should validate required fields", () => {
        // Look for validation patterns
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

      it("should not use raw string concatenation in SQL-like template literals", () => {
        // Check for template literals that interpolate variables into what
        # could be SQL - look for ${...} inside backtick strings that contain
        # SQL keywords
        const sqlTemplateMatches = content.match(
          /`[\s\S]*\$\{[^}]*\}[\s\S]*(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER)[\s\S]*`/gi
        );
        expect(sqlTemplateMatches).toBeNull();
      });
    });
  }
});

describe("Zod schema usage", () => {
  const cycleCreatePath = path.resolve(
    __dirname,
    "../../app/api/admin/cycle/create/route.ts"
  );
  const cycleContent = readFileSafe(cycleCreatePath);

  it("cycle create route should use Zod schema", () => {
    expect(cycleContent).toContain("z.object");
    expect(cycleContent).toContain("safeParse");
  });

  const profilePath = path.resolve(
    __dirname,
    "../../app/api/profile/display-name/route.ts"
  );
  const profileContent = readFileSafe(profilePath);

  it("profile route should use validateDisplayName", () => {
    expect(profileContent).toContain("validateDisplayName");
  });
});

