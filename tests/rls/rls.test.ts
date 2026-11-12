import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

/**
 * RLS policy tests.
 *
 * These tests verify the structure of the RLS migration file to ensure
 * policies are correctly defined. Integration tests against a live
 * Supabase instance should be added when a test database is available.
 */

describe("RLS policy structure", () => {
  const migrationPath = path.resolve(
    __dirname,
    "../../supabase/migrations/0002_rls_policies.sql"
  );

  it("migration file should exist", () => {
    expect(fs.existsSync(migrationPath)).toBe(true);
  });

  it("should not grant public SELECT on unpublished_queue", () => {
    const content = fs.readFileSync(migrationPath, "utf-8");

    const lines = content.split("\n");
    const unpublishedSelectLines = lines.filter(
      (line) =>
        line.startsWith("CREATE POLICY") &&
        line.includes(" ON unpublished_queue ") &&
        line.includes(" FOR SELECT ") &&
        (line.includes(" TO anon") || line.includes(" TO authenticated"))
    );
    expect(unpublishedSelectLines).toHaveLength(0);
  });

  it("should not grant public SELECT on admin_memberships", () => {
    const content = fs.readFileSync(migrationPath, "utf-8");

    const lines = content.split("\n");
    const adminMembershipSelectLines = lines.filter(
      (line) =>
        line.startsWith("CREATE POLICY") &&
        line.includes(" ON admin_memberships ") &&
        line.includes(" FOR SELECT ") &&
        (line.includes(" TO anon") || line.includes(" TO authenticated"))
    );
    expect(adminMembershipSelectLines).toHaveLength(0);
  });

  it("should grant public SELECT on congress_cycles and politicians", () => {
    const content = fs.readFileSync(migrationPath, "utf-8");

    expect(content).toContain(
      "CREATE POLICY congress_cycles_select_public ON congress_cycles FOR SELECT TO anon, authenticated"
    );
    expect(content).toContain(
      "CREATE POLICY politicians_select_public ON politicians FOR SELECT TO anon, authenticated"
    );
  });

  it("should restrict admin_memberships to admin role only", () => {
    const content = fs.readFileSync(migrationPath, "utf-8");

    const lines = content.split("\n");
    const publicAdminPolicyLines = lines.filter(
      (line) =>
        line.startsWith("CREATE POLICY") &&
        line.includes(" ON admin_memberships ") &&
        line.includes(" FOR ") &&
        (line.includes(" TO anon") || line.includes(" TO authenticated"))
    );
    expect(publicAdminPolicyLines).toHaveLength(0);
  });

  it("should have owner-only policies for user tables", () => {
    const content = fs.readFileSync(migrationPath, "utf-8");

    expect(content).toContain(
      "CREATE POLICY user_daily_results_select_owner ON user_daily_results FOR SELECT TO authenticated USING (auth.uid() = user_id)"
    );
    expect(content).toContain(
      "CREATE POLICY user_streaks_select_owner ON user_streaks FOR SELECT TO authenticated USING (auth.uid() = user_id)"
    );
  });

  it("should have admin-only policies for pending_roster_changes", () => {
    const content = fs.readFileSync(migrationPath, "utf-8");

    expect(content).toContain(
      "CREATE POLICY pending_roster_changes_select_admin ON pending_roster_changes FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()))"
    );
  });

  it("should have admin-only policies for admin_audit_events", () => {
    const content = fs.readFileSync(migrationPath, "utf-8");

    expect(content).toContain(
      "CREATE POLICY admin_audit_events_select_admin ON admin_audit_events FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM admin_memberships WHERE user_id = auth.uid()))"
    );
  });
});
