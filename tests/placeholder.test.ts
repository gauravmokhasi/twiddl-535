import { describe, it, expect } from "vitest";

/**
 * Placeholder test to keep the CI suite green while Phase 1 has no
 * domain tests yet. Real tests arrive in Phase 2 (RLS, auth, etc.).
 */
describe("Phase 1 foundation", () => {
  it("test infrastructure is configured and running", () => {
    expect(1 + 1).toBe(2);
  });

  it("vitest can import and run tests", () => {
    expect(true).toBe(true);
  });
});