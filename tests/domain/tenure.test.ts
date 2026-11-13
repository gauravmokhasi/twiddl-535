import { describe, it, expect } from "vitest";
import { calculateTenureYearsAsOf } from "../../domain/tenure";

describe("calculateTenureYearsAsOf", () => {
  const asOf = new Date("2027-01-03");

  it("returns 0 for no terms", () => {
    expect(calculateTenureYearsAsOf([], asOf)).toBe(0);
  });

  it("calculates tenure for a single ongoing term", () => {
    const terms = [{ start_date: "2010-01-03", end_date: null }];
    const years = calculateTenureYearsAsOf(terms, asOf);
    // ~17 years from 2010-01-03 to 2027-01-03
    expect(years).toBeGreaterThan(16);
    expect(years).toBeLessThan(18);
  });

  it("calculates tenure for a completed term", () => {
    const terms = [{ start_date: "2000-01-03", end_date: "2006-01-03" }];
    const years = calculateTenureYearsAsOf(terms, asOf);
    expect(years).toBeCloseTo(6, 0);
  });

  it("sums cumulative tenure across multiple terms", () => {
    const terms = [
      { start_date: "2000-01-03", end_date: "2006-01-03" }, // 6 years
      { start_date: "2010-01-03", end_date: null },          // ~17 years
    ];
    const years = calculateTenureYearsAsOf(terms, asOf);
    expect(years).toBeGreaterThan(22);
    expect(years).toBeLessThan(24);
  });

  it("handles terms that end before asOf date", () => {
    const terms = [{ start_date: "1990-01-03", end_date: "1994-01-03" }];
    const years = calculateTenureYearsAsOf(terms, asOf);
    expect(years).toBeCloseTo(4, 0);
  });

  it("handles future start date (0 tenure)", () => {
    const terms = [{ start_date: "2030-01-03", end_date: null }];
    const years = calculateTenureYearsAsOf(terms, asOf);
    expect(years).toBe(0);
  });
});