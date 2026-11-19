import { describe, it, expect } from "vitest";
import { calculateStreakMetrics } from "../../services/streaks";

const today = "2027-01-10";

function result(date: string, win: boolean) {
  return {
    puzzle_date: date,
    result: (win ? "win" : "loss") as "win" | "loss",
    guess_count: 3,
    used_photo_clue: false,
    completed_at: "2027-01-10T12:00:00Z",
  };
}

describe("calculateStreakMetrics", () => {
  it("returns zeros for no results", () => {
    const metrics = calculateStreakMetrics([], today);
    expect(metrics.current_streak).toBe(0);
    expect(metrics.longest_streak).toBe(0);
    expect(metrics.total_solved).toBe(0);
    expect(metrics.total_played).toBe(0);
    expect(metrics.success_rate).toBe(0);
    expect(metrics.last_solved_date).toBeNull();
  });

  it("counts a single win as streak 1", () => {
    const metrics = calculateStreakMetrics([result("2027-01-10", true)], today);
    expect(metrics.current_streak).toBe(1);
    expect(metrics.longest_streak).toBe(1);
    expect(metrics.total_solved).toBe(1);
    expect(metrics.success_rate).toBe(100);
  });

  it("resets streak to 0 when today is a loss", () => {
    const metrics = calculateStreakMetrics(
      [result("2027-01-08", true), result("2027-01-09", true), result("2027-01-10", false)],
      today
    );
    expect(metrics.current_streak).toBe(0);
    expect(metrics.longest_streak).toBe(2);
    expect(metrics.total_solved).toBe(2);
    expect(metrics.success_rate).toBe(67);
  });

  it("resets streak to 0 when today is missed", () => {
    const metrics = calculateStreakMetrics(
      [result("2027-01-08", true), result("2027-01-09", true)],
      today
    );
    expect(metrics.current_streak).toBe(0);
    expect(metrics.longest_streak).toBe(2);
  });

  it("builds consecutive win streak", () => {
    const metrics = calculateStreakMetrics(
      [
        result("2027-01-06", true),
        result("2027-01-07", true),
        result("2027-01-08", true),
        result("2027-01-09", true),
        result("2027-01-10", true),
      ],
      today
    );
    expect(metrics.current_streak).toBe(5);
    expect(metrics.longest_streak).toBe(5);
  });

  it("calculates longest streak across non-concurrent periods", () => {
    const metrics = calculateStreakMetrics(
      [
        result("2027-01-01", true),
        result("2027-01-02", true),
        result("2027-01-03", true), // streak of 3
        result("2027-01-04", false), // breaks
        result("2027-01-05", true),
        result("2027-01-06", true),
        result("2027-01-07", true),
        result("2027-01-08", true), // streak of 4 (longest)
        result("2027-01-09", false), // breaks
        result("2027-01-10", true), // today win, streak of 1
      ],
      today
    );
    expect(metrics.current_streak).toBe(1);
    expect(metrics.longest_streak).toBe(4);
  });

  it("handles gap in dates breaking streak", () => {
    const metrics = calculateStreakMetrics(
      [
        result("2027-01-06", true),
        result("2027-01-07", true),
        result("2027-01-09", true), // gap on 01-08
        result("2027-01-10", true),
      ],
      today
    );
    expect(metrics.current_streak).toBe(2); // 01-09, 01-10 only
    expect(metrics.longest_streak).toBe(2);
  });

  it("calculates success rate correctly", () => {
    const metrics = calculateStreakMetrics(
      [
        result("2027-01-01", true),
        result("2027-01-02", false),
        result("2027-01-03", true),
      ],
      today
    );
    expect(metrics.success_rate).toBe(67);
    expect(metrics.total_solved).toBe(2);
    expect(metrics.total_played).toBe(3);
  });
});
