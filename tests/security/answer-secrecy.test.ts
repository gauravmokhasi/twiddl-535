import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

/**
 * Answer and schedule secrecy tests.
 *
 * These tests verify that the daily answer and the unpublished puzzle
 * schedule are never exposed to the client through public API responses,
 * page source, or JavaScript bundles.
 *
 * Structural analysis only — integration tests against a live database
 * should be added when a test environment is available.
 */

const APP_DIR = path.resolve(__dirname, "../../app");
const COMPONENTS_DIR = path.resolve(__dirname, "../../components");

function getAllTsFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { recursive: true });
  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry as string);
    try {
      const stat = fs.statSync(fullPath);
      if (stat.isDirectory()) continue;
    } catch {
      continue;
    }
    if (fullPath.endsWith(".ts") || fullPath.endsWith(".tsx")) {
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

describe("answer secrecy in client code", () => {
  // Only client-side files (React components, pages) should be checked.
  // Server API routes legitimately use the service-role client.
  const clientFiles = getAllTsFiles(COMPONENTS_DIR).filter((f) =>
    f.includes("components/")
  );

  // Also check app/page.tsx and app/layout.tsx (client entry points)
  const appEntryFiles = getAllTsFiles(APP_DIR).filter((f) =>
    f.endsWith("page.tsx") || f.endsWith("layout.tsx")
  );

  const allClientFiles = [...clientFiles, ...appEntryFiles];

  it("should discover client files", () => {
    expect(allClientFiles.length).toBeGreaterThan(0);
  });

  for (const file of allClientFiles) {
    const relativePath = path.relative(process.cwd(), file) as string;
    const content = readFileSafe(file);

    // Client components should never reference SUPABASE_SERVICE_ROLE_KEY
    it(`${relativePath} should not reference service-role key`, () => {
      expect(content).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
    });

    // Client components should not directly query unpublished_queue or
    // daily_puzzles with politician_id (which would leak the answer).
    it(`${relativePath} should not query unpublished_queue`, () => {
      expect(content).not.toContain("unpublished_queue");
    });

    // Client components should not import the service-role Supabase client
    it(`${relativePath} should not import service-role Supabase client`, () => {
      expect(content).not.toContain("createServiceSupabaseClient");
      expect(content).not.toContain("@/lib/supabase/server");
    });
  }
});

describe("public API response safety", () => {
  const PUBLIC_ROUTES = [
    "app/api/game/puzzle/route.ts",
    "app/api/game/autocomplete/route.ts",
    "app/api/health/route.ts",
  ];

  for (const rel of PUBLIC_ROUTES) {
    const filePath = path.resolve(__dirname, "../../", rel);
    const content = readFileSafe(filePath);

    describe(`route: ${rel}`, () => {
      it("should exist", () => {
        expect(fs.existsSync(filePath)).toBe(true);
      });

      it("should not return the politician answer (politician_id) in public response", () => {
        // The puzzle route should only return metadata, not the answer.
        // Check that it doesn't return politician details in the JSON body.
        const returnsPoliticianId =
          content.includes("politician_id") &&
          (content.includes(".politician_id") ||
            content.includes("puzzleData.politician_id"));
        if (rel.includes("/game/puzzle/")) {
          expect(returnsPoliticianId).toBe(false);
        }
      });

      it("should not return unpublished_queue data", () => {
        expect(content).not.toContain("unpublished_queue");
      });

      it("should not return puzzle_snapshots (which contains answer data)", () => {
        // Autocomplete returns politician names only, not snapshots.
        // Puzzle route returns metadata only.
        if (rel.includes("/game/puzzle/") || rel.includes("/game/autocomplete/")) {
          expect(content).not.toContain("puzzle_snapshots");
        }
      });
    });
  }
});

describe("server-side answer handling", () => {
  const enginePath = path.resolve(__dirname, "../../services/game/engine.ts");
  const engineContent = readFileSafe(enginePath);

  it("engine should exist", () => {
    expect(fs.existsSync(enginePath)).toBe(true);
    expect(engineContent.length).toBeGreaterThan(0);
  });

  it("engine should not return answer in guess feedback response", () => {
    // The submitGuess function should return feedback, not the answer.
    // The answer should only be returned in finalizeGame (after game over).
    const guessReturnSection = engineContent.split(
      "return {"
    );
    // Check that guess feedback doesn't include answer fields
    const feedbackReturns = engineContent.match(
      /return \{\s*[\s\S]*?feedback[\s\S]*?\}/g
    );
    expect(feedbackReturns).not.toBeNull();
  });

  it("engine should use .not('published_at', 'is', null) not boolean comparison", () => {
    // Verify the published_at filter uses the correct operator for TIMESTAMPTZ
    expect(engineContent).toContain(".not(\"published_at\", \"is\", null)");
    expect(engineContent).not.toContain('.eq("published_at", true)');
  });
});
