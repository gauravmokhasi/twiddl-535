import { describe, it, expect } from "vitest";
import { calculateFeedback } from "../../domain/feedback";
import { DEFAULT_TENURE_THRESHOLDS } from "../../domain/thresholds";

const baseAttributes = {
  id: "p1",
  name: "Test Politician",
  state: "CA",
  party: "Democrat",
  chamber: "house",
  gender: "male",
  born_on: "1970-01-15",
  terms: [
    { start_date: "2010-01-03", end_date: null, congress_number: 117, chamber: "house", state: "CA", party: "Democrat" },
  ],
};

describe("tenure feedback thresholds", () => {
  it("green: tenure difference 0-3 years", () => {
    const guessTerms = [
      { start_date: "2024-01-03", end_date: null, congress_number: 117, chamber: "house", state: "CA", party: "Democrat" },
    ];
    const answerTerms = [
      { start_date: "2025-01-03", end_date: null, congress_number: 117, chamber: "house", state: "CA", party: "Democrat" },
    ];

    const result = calculateFeedback(
      { ...baseAttributes, terms: guessTerms },
      { ...baseAttributes, terms: answerTerms },
      new Date("2027-01-03"),
      { greenMax: 3, orangeMax: 10 },
      { greenMax: 3, orangeMax: 10 }
    );
    // Diff is ~1 year, should be green
    expect(result.tenure.color).toBe("green");
  });

  it("orange: tenure difference 4-10 years", () => {
    const guessTerms = [
      { start_date: "2014-01-03", end_date: null, congress_number: 117, chamber: "house", state: "CA", party: "Democrat" },
    ];
    const answerTerms = [
      { start_date: "2024-01-03", end_date: null, congress_number: 117, chamber: "house", state: "CA", party: "Democrat" },
    ];

    const result = calculateFeedback(
      { ...baseAttributes, terms: guessTerms },
      { ...baseAttributes, terms: answerTerms },
      new Date("2027-01-03"),
      { greenMax: 3, orangeMax: 10 },
      { greenMax: 3, orangeMax: 10 }
    );
    // Diff is ~10 years, should be orange
    expect(result.tenure.color).toBe("orange");
  });

  it("red: tenure difference 11+ years", () => {
    const guessTerms = [
      { start_date: "1990-01-03", end_date: null, congress_number: 117, chamber: "house", state: "CA", party: "Democrat" },
    ];
    const answerTerms = [
      { start_date: "2010-01-03", end_date: null, congress_number: 117, chamber: "house", state: "CA", party: "Democrat" },
    ];

    const result = calculateFeedback(
      { ...baseAttributes, terms: guessTerms },
      { ...baseAttributes, terms: answerTerms },
      new Date("2027-01-03"),
      { greenMax: 3, orangeMax: 10 },
      { greenMax: 3, orangeMax: 10 }
    );
    // Diff is ~20 years, should be red
    expect(result.tenure.color).toBe("red");
  });
});