import { describe, it, expect } from "vitest";
import { validateDisplayName } from "../../services/profile";

describe("validateDisplayName", () => {
  it("accepts valid names", () => {
    expect(validateDisplayName("Alice")).toEqual({ valid: true });
    expect(validateDisplayName("Bob Smith")).toEqual({ valid: true });
    expect(validateDisplayName("A-B_C.D")).toEqual({ valid: true });
    expect(validateDisplayName("  Alice  ")).toEqual({ valid: true }); // trimmed
  });

  it("rejects non-string input", () => {
    expect(validateDisplayName(null)).toEqual({
      valid: false,
      reason: "Display name must be a string.",
    });
    expect(validateDisplayName(123)).toEqual({
      valid: false,
      reason: "Display name must be a string.",
    });
  });

  it("rejects names too short", () => {
    expect(validateDisplayName("A")).toEqual({
      valid: false,
      reason: "Display name must be at least 2 characters.",
    });
  });

  it("rejects names too long", () => {
    expect(validateDisplayName("A".repeat(31))).toEqual({
      valid: false,
      reason: "Display name must be at most 30 characters.",
    });
  });

  it("rejects invalid characters", () => {
    expect(validateDisplayName("Alice@")).toEqual({
      valid: false,
      reason: expect.stringContaining("may only contain"),
    });
    expect(validateDisplayName("Alice!")).toEqual({
      valid: false,
      reason: expect.stringContaining("may only contain"),
    });
  });

  it("rejects reserved names", () => {
    expect(validateDisplayName("admin")).toEqual({
      valid: false,
      reason: "This display name is reserved.",
    });
    expect(validateDisplayName("ADMIN")).toEqual({
      valid: false,
      reason: "This display name is reserved.",
    });
    expect(validateDisplayName("system")).toEqual({
      valid: false,
      reason: "This display name is reserved.",
    });
  });
});
