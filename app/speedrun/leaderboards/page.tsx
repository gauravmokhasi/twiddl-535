"use client";

import { useEffect, useState } from "react";

interface LeaderboardRow {
  rank: number;
  display_name: string;
  elapsed_seconds: number;
  achieved_at: string;
}

const MILESTONES = [10, 30, 60, 100] as const;
const PERIODS = ["daily", "monthly", "alltime"] as const;

export default function SpeedrunLeaderboardsPage() {
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [milestone, setMilestone] = useState(10);
  const [period, setPeriod] = useState("alltime");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function fetchLeaderboard() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        "/api/speedrun/leaderboards?milestone=" + milestone + "&period=" + period
      );
      if (!res.ok) throw new Error("Failed to load leaderboard.");
      const data = await res.json();
      setLeaderboard(data.leaderboard || []);
    } catch {
      setError("Unable to load leaderboard. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchLeaderboard();
  }, [milestone, period]);

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return m + ":" + sec.toString().padStart(2, "0");
  };

  if (loading && leaderboard.length === 0) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center py-12 px-6 safe-area-bottom">
        <p className="text-muted font-mono text-sm tracking-widest uppercase">
          Loading leaderboard...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col safe-area-bottom">
      <header className="flex-1 flex flex-col justify-center py-12 px-6 sm:py-20 sm:px-12 text-center">
        <div className="inline-flex items-center gap-2 mb-6">
          <span className="font-serif text-2xl font-semibold tracking-tighter text-ink flex items-center gap-1">
            TWIDDL
            <span className="text-accent">535</span>
          </span>
        </div>
        <h1 className="font-serif text-4xl sm:text-5xl font-bold text-ink mb-4 tracking-tight leading-tight">
          Speedrun Leaderboards
        </h1>
        <p className="text-lg sm:text-xl text-ink-soft max-w-2xl mx-auto leading-relaxed mb-10">
          Ranked by fastest elapsed time to identification milestone.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center max-w-md mx-auto mb-12">
          {MILESTONES.map((m) => (
            <button
              key={m}
              onClick={() => setMilestone(m)}
              className={milestone === m
                ? "px-5 py-3 rounded-none font-serif text-sm font-semibold border border-ink bg-ink text-surface hover:bg-accent hover:text-surface hover:border-accent transition-colors active:scale-95"
                : "px-5 py-3 rounded-none font-serif text-sm font-semibold border border-border bg-surface text-ink hover:bg-surface-muted hover:border-accent-soft transition-colors active:scale-95"}
            >
              {m} Senators
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center max-w-md mx-auto mb-12">
          {PERIODS.map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={period === p
                ? "px-5 py-3 rounded-none font-serif text-sm font-semibold border border-ink bg-ink text-surface hover:bg-accent hover:text-surface hover:border-accent transition-colors active:scale-95"
                : "px-5 py-3 rounded-none font-serif text-sm font-semibold border border-border bg-surface text-ink hover:bg-surface-muted hover:border-accent-soft transition-colors active:scale-95"}
            >
              {p.charAt(0).toUpperCase() + p.slice(1)}
            </button>
          ))}
        </div>

        {error && (
          <div className="max-w-md mx-auto mb-10 p-4 rounded-none border border-incorrect bg-incorrect-soft text-incorrect text-sm">
            {error}
          </div>
        )}

        <div className="max-w-2xl mx-auto px-6">
          <div className="rounded-none border border-border bg-surface overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-surface-muted">
                  <th className="px-5 py-4 text-[10px] font-mono font-bold uppercase tracking-widest text-muted">Rank</th>
                  <th className="px-5 py-4 text-[10px] font-mono font-bold uppercase tracking-widest text-muted">Player</th>
                  <th className="px-5 py-4 text-[10px] font-mono font-bold uppercase tracking-widest text-muted text-right">Time</th>
                  <th className="px-5 py-4 text-[10px] font-mono font-bold uppercase tracking-widest text-muted text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {leaderboard.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-12 text-center text-muted">
                      No results yet.
                    </td>
                  </tr>
                ) : (
                  leaderboard.map((row) => (
                    <tr key={row.achieved_at + row.display_name}>
                      <td className="px-5 py-4 text-sm font-mono text-muted-soft">#{row.rank}</td>
                      <td className="px-5 py-4 text-sm font-medium text-ink">{row.display_name}</td>
                      <td className="px-5 py-4 text-sm font-mono text-ink text-right">{formatTime(row.elapsed_seconds)}</td>
                      <td className="px-5 py-4 text-sm font-mono text-muted-soft text-right">{new Date(row.achieved_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</td>
                    </tr>
                  ))}
                )}
              </tbody>
            </table>
          </div>
        </div>

        <nav className="mt-12 flex gap-8 justify-center text-xs font-mono text-muted tracking-widest uppercase">
          <span className="hover:text-accent transition-colors">Daily Challenge</span>
          <span className="border-l border-border pl-4">Speedrun</span>
          <span className="hover:text-accent transition-colors">Leaderboards</span>
        </nav>
      </header>
    </div>
  );
}