"use client";

import { useEffect, useState } from "react";

interface LeaderboardRow {
  rank: number;
  display_name: string;
  elapsed_seconds: number;
  achieved_at: string;
}

export default function SpeedrunLeaderboardsPage() {
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [milestone, setMilestone] = useState(10);
  const [period, setPeriod] = useState("alltime");

  async function fetchLeaderboard() {
    try {
      const res = await fetch(`/api/speedrun/leaderboards?milestone=${milestone}&period=${period}`);
      const data = await res.json();
      setLeaderboard(data.leaderboard || []);
    } catch {
      setLeaderboard([]);
    }
  }

  useEffect(() => {
    fetchLeaderboard();
  }, [milestone, period]);

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec.toString().padStart(2, "0")}`;
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <header className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight">Speedrun Leaderboards</h1>
          <p className="text-gray-600 mt-2">Ranked by fastest elapsed time to milestone.</p>
        </header>

        <div className="flex gap-4 mb-6">
          {[10, 30, 60, 100].map((m) => (
            <button
              key={m}
              onClick={() => setMilestone(m)}
              className={`px-3 py-1 rounded-md text-sm font-medium transition-colors ${
                milestone === m
                  ? "bg-blue-600 text-white"
                  : "bg-white text-gray-700 border border-gray-300 hover:bg-gray-50"
              }`}
            >
              {m} Senators
            </button>
          ))}
          <div className="flex-1"></div>
          {["daily", "monthly", "alltime"].map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-3 py-1 rounded-md text-sm font-medium transition-colors ${
                period === p
                  ? "bg-blue-600 text-white"
                  : "bg-white text-gray-700 border border-gray-300 hover:bg-gray-50"
              }`}
            >
              {p.charAt(0).toUpperCase() + p.slice(1)}
            </button>
          ))}
        </div>

        <div className="bg-white rounded-lg shadow overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="px-4 py-3 text-sm font-semibold text-gray-500">Rank</th>
                <th className="px-4 py-3 text-sm font-semibold text-gray-500">Player</th>
                <th className="px-4 py-3 text-sm font-semibold text-gray-500">Time</th>
                <th className="px-4 py-3 text-sm font-semibold text-gray-500">Date</th>
              </tr>
            </thead>
            <tbody>
              {leaderboard.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-gray-500">
                    No results yet.
                  </td>
                </tr>
              ) : (
                leaderboard.map((row) => (
                  <tr key={row.achieved_at + row.display_name} className="border-b border-gray-100">
                    <td className="px-4 py-3 text-sm text-gray-500">#{row.rank}</td>
                    <td className="px-4 py-3 text-sm font-medium">{row.display_name}</td>
                    <td className="px-4 py-3 text-sm font-mono font-medium">{formatTime(row.elapsed_seconds)}</td>
                    <td className="px-4 py-3 text-sm text-gray-500">{new Date(row.achieved_at).toLocaleDateString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
