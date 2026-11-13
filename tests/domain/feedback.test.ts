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

describe("calculateFeedback - exact match", () => {
  it("should return all green for exact match", () => {
    const result = calculateFeedback(
      { ...baseAttributes },
      { ...baseAttributes },
      new Date("2027-01-03"),
      DEFAULT_AGE_THRESHOLDS,
      DEFAULT_TENURE_THRESHOLDS
    );

    expect(result.correct).toBe(true);
    expect(result.state.color).toBe("green");
    expect(result.state.detail).toBe("same");
    expect(result.party.color).toBe("green");
    expect(result.party.match).toBe(true);
    expect(result.chamber.color).toBe("green");
    expect(result.chamber.match).toBe(true);
    expect(result.age.color).toBe("green");
    expect(result.gender.color).toBe("green");
    expect(result.tenure.color).toBe("green");
  });
});

describe("calculateFeedback - state", () => {
  it("should return red for different state", () => {
    const result = calculateFeedback(
      { ...baseAttributes, state: "NY" },
      { ...baseAttributes, state: "CA" },
      new Date("2027-01-03"),
      DEFAULT_AGE_THRESHOLDS,
      DEFAULT_TENURE_THRESHOLDS
    );
    expect(result.state.color).toBe("red");
    expect(result.state.detail).toBe("other");
  });

  it("should return orange for bordering states", () => {
    const result = calculateFeedback(
      { ...baseAttributes, state: "OR" },
      { ...baseAttributes, state: "CA" },
      new Date("2027-01-03"),
      DEFAULT_AGE_THRESHOLDS,
      DEFAULT_TENURE_THRESHOLDS
    );
    expect(result.state.color).toBe("orange");
    expect(result.state.detail).toBe("bordering");
  });
});

describe("calculateFeedback - party/chamber/gender", () => {
  it("should return red for different party", () => {
    const result = calculateFeedback(
      { ...baseAttributes, party: "Republican" },
      { ...baseAttributes, party: "Democrat" },
      new Date("2027-01-03"),
      DEFAULT_AGE_THRESHOLDS,
      DEFAULT_TENURE_THRESHOLDS
    );
    expect(result.party.color).toBe("red");
    expect(result.party.match).toBe(false);
  });

  it("should return red for different chamber", () => {
    const result = calculateFeedback(
      { ...baseAttributes, chamber: "senate" },
      { ...baseAttributes, chamber: "house" },
      new Date("2027-01-03"),
      DEFAULT_AGE_THRESHOLDS,
      DEFAULT_TENURE_THRESHOLDS
    );
    expect(result.chamber.color).toBe("red");
    expect(result.chamber.match).toBe(false);
  });

  it("should return green for same gender", () => {
    const result = calculateFeedback(
      { ...baseAttributes, gender: "female" },
      { ...baseAttributes, gender: "female" },
      new Date("2027-01-03"),
      DEFAULT_AGE_THRESHOLDS,
      DEFAULT_TENURE_THRESHOLDS
    );
    expect(result.gender.color).toBe("green");
    expect(result.gender.match).toBe(true);
  });

  it("should return red for different gender", () => {
    const result = calculateFeedback(
      { ...baseAttributes, gender: "male" },
      { ...baseAttributes, gender: "female" },
      new Date("2027-01-03"),
      DEFAULT_AGE_THRESHOLDS,
      DEFAULT_TENURE_THRESHOLDS
    );
    expect(result.gender.color).toBe("red");
    expect(result.gender.match).toBe(false);
  });
});