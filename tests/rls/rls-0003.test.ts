import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

/**
 * RLS policy tests for migration 0003 (roster operations).
 *
 * Verifies the roster_verification_checks table and the unique index
 * enforcing one politician per cycle in daily_puzzles.
 */

const migrationPath = path.resolve(
  __dirname,
  "../../supabase/migrations/0003_roster_operations.sql"
);

describe("RLS policy structure (0003 - roster operations)", () => {
  it("migration file should exist", () => {
    expect(fs.existsSync(migrationPath)).toBe(true);
  });

  const content = fs.readFileSync(migrationPath, "utf-8");

  it("should enable RLS on roster_verification_checks", () => {
    expect(content).toContain(
      "ALTER TABLE roster_verification_checks ENABLE ROW LEVEL SECURITY;"
    );
  });

  it("should have public select on roster_verification_checks", () => {
    expect(content).toContain("roster_verification_checks_select_public");
    expect(content).toContain(
      "ON roster_verification_checks FOR SELECT TO anon, authenticated"
    );
  });

  it("should have admin-only insert on roster_verification_checks", () => {
    expect(content).toContain(
      "roster_verification_checks_insert_admin"
    );
    expect(content).toContain(
      "ON roster_verification_checks FOR INSERT TO authenticated"
    );
    expect(content).toContain("admin_memberships");
  });

  it("should create unique index for one politician per cycle in daily_puzzles", () => {
    expect(content).toContain(
      "idx_daily_puzzles_one_politician_per_cycle"
    );
    expect(content).toContain("UNIQUE INDEX");
    expect(content).toContain(
      "daily_puzzles(congress_cycle_id, politician_id)"
    );
  });

  it("should not allow public write on roster_verification_checks without admin check", () => {
    const writeLines = content.split("\n").filter(
      (line) =>
        line.startsWith("CREATE POLICY") &&
        line.includes(" ON roster_verification_checks ") &&
        line.includes(" FOR ") &&
        !line.includes(" FOR SELECT ")
    );
    for (const line of writeLines) {
      expect(line).toContain("admin_memberships");
    }
  });
});
