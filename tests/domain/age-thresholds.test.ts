import { describe, it, expect } from "vitest";
import { calculateFeedback } from "../../domain/feedback";
import { DEFAULT_AGE_THRESHOLDS, DEFAULT_TENURE_THRESHOLDS } from "../../domain/thresholds";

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

const answerBornOn = "1970-01-15"; // age 57 on 2027-01-03

describe("age feedback thresholds", () => {
  it("green: age difference 0-3 years", () => {
    // guess born 1968 -> age 59, diff = 2 (green)
    const result = calculateFeedback(
      { ...baseAttributes, born_on: "1968-01-15" },
      { ...baseAttributes, born_on: answerBornOn },
      new Date("2027-01-03"),
      DEFAULT_AGE_THRESHOLDS,
      DEFAULT_TENURE_THRESHOLDS
    );
    expect(result.age.color).toBe("green");
    expect(result.age.yearsDifference).toBe(2);
  });

  it("orange: age difference exactly 4 years", () => {
    // guess born 1966 -> age 61, diff = 4 (orange)
    const result = calculateFeedback(
      { ...baseAttributes, born_on: "1966-01-15" },
      { ...baseAttributes, born_on: answerBornOn },
      new Date("2027-01-03"),
      DEFAULT_AGE_THRESHOLDS,
      DEFAULT_TENURE_THRESHOLDS
    );
    expect(result.age.color).toBe("orange");
  });

  it("orange: age difference exactly 10 years", () => {
    // guess born 1960 -> age 67, diff = 10 (orange)
    const result = calculateFeedback(
      { ...baseAttributes, born_on: "1960-01-15" },
      { ...baseAttributes, born_on: answerBornOn },
      new Date("2027-01-03"),
      DEFAULT_AGE_THRESHOLDS,
      DEFAULT_TENURE_THRESHOLDS
    );
    expect(result.age.color).toBe("orange");
    expect(result.age.yearsDifference).toBe(10);
  });

  it("red: age difference 11+ years", () => {
    // guess born 1950 -> age 77, diff = 20 (red)
    const result = calculateFeedback(
      { ...baseAttributes, born_on: "1950-01-15" },
      { ...baseAttributes, born_on: answerBornOn },
      new Date("2027-01-03"),
      DEFAULT_AGE_THRESHOLDS,
      DEFAULT_TENURE_THRESHOLDS
    );
    expect(result.age.color).toBe("red");
    expect(result.age.yearsDifference).toBe(20);
  });

  it("direction: older when guess is older", () => {
    const result = calculateFeedback(
      { ...baseAttributes, born_on: "1960-01-15" },
      { ...baseAttributes, born_on: answerBornOn },
      new Date("2027-01-03"),
      DEFAULT_AGE_THRESHOLDS,
      DEFAULT_TENURE_THRESHOLDS
    );
    expect(result.age.direction).toBe("older");
  });

  it("direction: younger when guess is younger", () => {
    const result = calculateFeedback(
      { ...baseAttributes, born_on: "1980-01-15" },
      { ...baseAttributes, born_on: answerBornOn },
      new Date("2027-01-03"),
      DEFAULT_AGE_THRESHOLDS,
      DEFAULT_TENURE_THRESHOLDS
    );
    expect(result.age.direction).toBe("younger");
  });

  it("direction: same when ages equal", () => {
    const result = calculateFeedback(
      { ...baseAttributes, born_on: answerBornOn },
      { ...baseAttributes, born_on: answerBornOn },
      new Date("2027-01-03"),
      DEFAULT_AGE_THRESHOLDS,
      DEFAULT_TENURE_THRESHOLDS
    );
    expect(result.age.direction).toBe("same");
  });

  it("handles missing birth date gracefully", () => {
    const result = calculateFeedback(
      { ...baseAttributes, born_on: null },
      { ...baseAttributes, born_on: answerBornOn },
      new Date("2027-01-03"),
      DEFAULT_AGE_THRESHOLDS,
      DEFAULT_TENURE_THRESHOLDS
    );
    expect(result.age.color).toBe("red");
  });
});