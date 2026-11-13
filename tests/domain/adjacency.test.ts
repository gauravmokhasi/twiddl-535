import { describe, it, expect } from "vitest";
import { areStatesAdjacent, getBorderingStates, getAllStateCodes } from "../../domain/adjacency";

describe("areStatesAdjacent", () => {
  it("returns true for bordering states", () => {
    expect(areStatesAdjacent("CA", "OR")).toBe(true);
    expect(areStatesAdjacent("OR", "CA")).toBe(true);
    expect(areStatesAdjacent("NY", "PA")).toBe(true);
    expect(areStatesAdjacent("VA", "MD")).toBe(true);
  });

  it("returns false for non-bordering states", () => {
    expect(areStatesAdjacent("CA", "NY")).toBe(false);
    expect(areStatesAdjacent("TX", "ME")).toBe(false);
    expect(areStatesAdjacent("FL", "WA")).toBe(false);
  });

  it("returns false for same state", () => {
    expect(areStatesAdjacent("CA", "CA")).toBe(false);
    expect(areStatesAdjacent("NY", "NY")).toBe(false);
  });

  it("returns false for empty or unknown states", () => {
    expect(areStatesAdjacent("", "CA")).toBe(false);
    expect(areStatesAdjacent("CA", "")).toBe(false);
    expect(areStatesAdjacent("XX", "CA")).toBe(false);
    expect(areStatesAdjacent("CA", "YY")).toBe(false);
  });

  it("handles Alaska and Hawaii (no borders)", () => {
    expect(areStatesAdjacent("AK", "WA")).toBe(false);
    expect(areStatesAdjacent("HI", "CA")).toBe(false);
  });
});

describe("getBorderingStates", () => {
  it("returns bordering states for California", () => {
    const borders = getBorderingStates("CA");
    expect(borders.has("OR")).toBe(true);
    expect(borders.has("NV")).toBe(true);
    expect(borders.has("AZ")).toBe(true);
    expect(borders.has("NY")).toBe(false);
  });

  it("returns empty set for Alaska", () => {
    const borders = getBorderingStates("AK");
    expect(borders.size).toBe(0);
  });

  it("returns empty set for unknown state", () => {
    const borders = getBorderingStates("XX");
    expect(borders.size).toBe(0);
  });
});

describe("getAllStateCodes", () => {
  it("returns all 50 states plus DC", () => {
    const codes = getAllStateCodes();
    expect(codes).toContain("CA");
    expect(codes).toContain("NY");
    expect(codes).toContain("TX");
    expect(codes).toContain("DC");
    expect(codes.length).toBeGreaterThanOrEqual(50);
  });
});