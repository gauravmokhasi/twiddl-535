import { describe, it, expect } from "vitest";
import { calculateNameSimilarity } from "../../domain/name-similarity";

describe("calculateNameSimilarity", () => {
  it("exact match returns 100", () => {
    expect(calculateNameSimilarity("John Smith", "John Smith").percentage).toBe(100);
  });
  it("case insensitive", () => {
    expect(calculateNameSimilarity("john smith", "John Smith").percentage).toBe(100);
  });
  it("normalizes hyphens and apostrophes", () => {
    expect(calculateNameSimilarity("O'Brien", "OBrien").percentage).toBe(100);
  });
  it("partial match", () => {
    const r = calculateNameSimilarity("John Smith", "John Smyth");
    expect(r.percentage).toBeGreaterThan(0);
    expect(r.percentage).toBeLessThan(100);
  });
  it("empty names return 0", () => {
    expect(calculateNameSimilarity("", "John Smith").percentage).toBe(0);
    expect(calculateNameSimilarity("John Smith", "").percentage).toBe(0);
  });
  it("completely different names return low score", () => {
    const r = calculateNameSimilarity("John Smith", "Mary Jones");
    expect(r.percentage).toBeLessThan(40);
  });
});
