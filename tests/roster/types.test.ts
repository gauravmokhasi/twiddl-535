import { describe, it, expect } from "vitest";
import {
  isAuthoritativeConfirmation,
  samePerson,
} from "../../services/roster/types";

describe("isAuthoritativeConfirmation", () => {
  it("returns true only for confirmed + authoritative source", () => {
    expect(isAuthoritativeConfirmation("confirmed", true)).toBe(true);
    expect(isAuthoritativeConfirmation("confirmed", false)).toBe(false);
    expect(isAuthoritativeConfirmation("pending", true)).toBe(false);
    expect(isAuthoritativeConfirmation("projected", true)).toBe(false);
    expect(isAuthoritativeConfirmation("rejected", true)).toBe(false);
  });
});

describe("samePerson", () => {
  const baseRoster = {
    id: "p-1",
    externalId: "B000001",
    name: "Jane Doe",
    state: "CA",
    chamber: "house" as const,
    party: "Democrat",
    confirmationStatus: "confirmed" as const,
    inEligibleRoster: true,
    inQueue: false,
    published: false,
  };

  it("matches by bioGuideId/externalId", () => {
    const member = { ...baseRoster, externalId: "B000001", bioGuideId: "B000001" };
    const source = { bioGuideId: "B000001", externalId: "B000001" } as any;
    expect(samePerson(source, baseRoster)).toBe(true);
  });

  it("matches by name + state", () => {
    const source = {
      name: "Jane Doe",
      state: "CA",
      externalId: "OTHER",
      bioGuideId: undefined,
    } as any;
    expect(samePerson(source, baseRoster)).toBe(true);
  });

  it("does not match different state", () => {
    const source = {
      name: "Jane Doe",
      state: "NY",
      externalId: "OTHER",
      bioGuideId: undefined,
    } as any;
    expect(samePerson(source, baseRoster)).toBe(false);
  });
});
