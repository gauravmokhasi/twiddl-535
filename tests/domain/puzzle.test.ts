import { describe, it, expect } from "vitest";
import {
  getTodayNewYorkDate,
  formatDateInTimezone,
  isCurrentNyDate,
} from "../../domain/puzzle";

describe("getTodayNewYorkDate", () => {
  it("returns a YYYY-MM-DD formatted date string", () => {
    const dateStr = getTodayNewYorkDate();
    expect(/^\d{4}-\d{2}-\d{2}$/.test(dateStr)).toBe(true);
  });

  it("returns consistent date on same day", () => {
    const d1 = getTodayNewYorkDate();
    const d2 = getTodayNewYorkDate();
    expect(d1).toBe(d2);
  });
});

describe("formatDateInTimezone", () => {
  it("formats date in America/New_York", () => {
    // January 3, 2027 at 5:00 UTC = midnight EST (UTC-5)
    const date = new Date(Date.UTC(2027, 0, 3, 5, 0, 0));
    const result = formatDateInTimezone(date, "America/New_York");
    expect(result).toBe("2027-01-03");
  });

  it("handles DST transition correctly", () => {
    // July 15, 2027 at 4:00 UTC = midnight EDT (UTC-4)
    const date = new Date(Date.UTC(2027, 6, 15, 4, 0, 0));
    const result = formatDateInTimezone(date, "America/New_York");
    expect(result).toBe("2027-07-15");
  });

  it("correctly handles date boundary near midnight UTC", () => {
    // January 2, 2027 at 23:00 UTC = January 2, 2027 at 18:00 EST (still same day)
    const date = new Date(Date.UTC(2027, 0, 2, 23, 0, 0));
    const result = formatDateInTimezone(date, "America/New_York");
    expect(result).toBe("2027-01-02");
  });

  it("correctly rolls over to next day in NY when it's late UTC", () => {
    // January 3, 2027 at 1:00 UTC = January 2, 2027 at 20:00 EST (still Jan 2 in NY)
    const date = new Date(Date.UTC(2027, 0, 3, 1, 0, 0));
    const result = formatDateInTimezone(date, "America/New_York");
    expect(result).toBe("2027-01-02");
  });
});

describe("isCurrentNyDate", () => {
  it("returns true for current NY date", () => {
    const today = getTodayNewYorkDate();
    expect(isCurrentNyDate(today)).toBe(true);
  });

  it("returns false for yesterday's date", () => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = formatDateInTimezone(yesterday, "America/New_York");
    expect(isCurrentNyDate(yesterdayStr)).toBe(false);
  });
});