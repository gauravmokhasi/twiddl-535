"use client";

import { useEffect, useState } from "react";
import { GuessInput } from "@/components/game/GuessInput";
import { ClueChip } from "./ClueChip";

interface Senator {
  id: string;
  name: string;
  state: string;
  party: string;
  chamber: string;
  gender: string;
  born_on: string | null;
  photo_url: string | null;
  terms: any[];
}

export function Speedrun() {
  const [run, setRun] = useState<{ run_id: string; senator_count: number; start_time: string; current_senator: Senator } | null>(null);
  const [state, setState] = useState<any>(null);
  const [guessInput, setGuessInput] = useState("");
  const [autocompleteResults, setAutocompleteResults] = useState<any[]>([]);
  const [autocompleteOpen, setAutocompleteOpen] = useState(false);
  const [guesses, setGuesses] = useState<any[]>([]);
  const [gameOver, setGameOver] = useState(false);
  const [result, setResult] = useState<"win" | "loss" | null>(null);
  const [reveal, setReveal] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [timer, setTimer] = useState(0);

  useEffect(() => {
    ensureGuestSession().then(() => startRun());
  }, []);

  async function ensureGuestSession() {
    try {
      await fetch("/api/guest/session", { method: "POST" });
    } catch {
      // Session may already exist (cookie set) — that's fine.
    }
  }

  useEffect(() => {
    if (run && !gameOver) {
      const id = setInterval(() => {
        const now = Date.now();
        const start = new Date(run.start_time).getTime();
        setTimer(Math.floor((now - start) / 1000));
      }, 1000);
      return () => clearInterval(id);
    }
  }, [run, gameOver]);

  async function startRun() {
    try {
      setLoading(true);
      const res = await fetch("/api/speedrun/start", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to start run.");
      setRun(data);
      await fetchRunState();
    } catch {
      setError("Failed to start run. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function fetchRunState() {
    try {
      const res = await fetch("/api/speedrun/state");
      const data = await res.json();
      setState(data);
    } catch {
      // Ignore state fetch errors
    }
  }

  useEffect(() => {
    if (guessInput.length >= 1) {
      const id = setTimeout(async () => {
        try {
          const res = await fetch(`/api/game/autocomplete?q=${encodeURIComponent(guessInput)}`);
          const data = await res.json();
          setAutocompleteResults(data.results || []);
          setAutocompleteOpen(true);
        } catch {
          setAutocompleteResults([]);
        }
      }, 250);
      return () => clearTimeout(id);
    } else {
      setAutocompleteResults([]);
      setAutocompleteOpen(false);
    }
  }, [guessInput]);

  function handleSelectPolitician(politician: any) {
    setGuessInput("");
    setAutocompleteResults([]);
    setAutocompleteOpen(false);
    submitGuess(politician.id);
  }

  async function submitGuess(politicianId: string) {
    if (gameOver) return;
    setError(null);
    try {
      const res = await fetch("/api/speedrun/guess", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ run_id: run!.run_id, politician_id: politicianId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Guess failed. Please try again.");
        return;
      }

      setGuesses((prev) => [...prev, { ...data.clue, guess_number: data.guess_number }]);
      if (data.run_ended) {
        setGameOver(true);
        setResult(data.result);
        setReveal(data.run_summary);
      } else {
        fetchRunState();
      }
    } catch {
      setError("Guess failed. Please try again.");
    }
  }

  function formatTime(seconds: number) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  }

  if (loading) {
    return <p className="text-center text-gray-500">Starting run...</p>;
  }
  if (!run) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-600 mb-4">No active run.</p>
        {error && (
          <div className="mb-4 rounded-md bg-red-50 p-3 text-red-700 text-sm">
            {error}
          </div>
        )}
        <button
          onClick={() => {
            setError(null);
            ensureGuestSession().then(() => startRun());
          }}
          className="px-6 py-3 bg-blue-600 text-white rounded-md font-medium hover:bg-blue-700 transition-colors"
        >
          Start Run
        </button>
      </div>
    );
  }

  const currentSenator = run.current_senator;

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl font-semibold">Senate Speedrun</h2>
            <p className="text-sm text-gray-500">{state?.identified_count ?? 0} / {run.senator_count} identified</p>
          </div>
          <div className="text-right">
            <div className="text-xs text-gray-500">Time</div>
            <div className="text-2xl font-mono font-bold">{formatTime(timer)}</div>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {currentSenator.photo_url && (
            <img
              src={currentSenator.photo_url}
              alt={`${currentSenator.name} official photo`}
              className="w-48 h-60 object-cover rounded-lg shadow-md"
              loading="eager"
              decoding="async"
            />
          )}
          <div className="flex-1">
            <h3 className="text-2xl font-bold">{currentSenator.name}</h3>
            <p className="text-gray-600">
              {currentSenator.state} · {currentSenator.party} · {currentSenator.chamber}
            </p>
          </div>
        </div>
        {!gameOver && (
          <>
            <GuessInput
              value={guessInput}
              onChange={(e) => setGuessInput(e.target.value)}
              results={autocompleteResults}
              open={autocompleteOpen}
              onResultSelect={handleSelectPolitician}
              disabled={guesses.length >= 4}
              placeholder="Guess the Senator..."
            />
            {guesses.length > 0 && (
              <div className="mt-4 space-y-2">
                {guesses.map((g, i) => (
                  <div key={i} className="flex items-center gap-4 p-3 rounded-lg border bg-gray-50">
                    <span className="w-6 text-center font-mono text-sm">{g.guess_number}</span>
                    <div className="grid grid-cols-5 gap-1 text-xs font-medium">
                      <ClueChip color={g.state.color}>{g.state.detail}</ClueChip>
                      <ClueChip color={g.party.color}>{g.party.match ? "Same party" : "Different party"}</ClueChip>
                      <ClueChip color={g.age.color}>{g.age.direction} {g.age.yearsDifference}y</ClueChip>
                      <ClueChip color={g.senate_tenure.color}>{g.senate_tenure.direction} {g.senate_tenure.yearsDifference}y</ClueChip>
                      <ClueChip color={g.gender.color}>{g.gender.match ? "Same gender" : "Different gender"}</ClueChip>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {error && (
              <div className="mt-2 rounded-md bg-red-50 p-3 text-red-700 text-sm">{error}</div>
            )}
          </>
        )}
      </div>

      {gameOver && reveal && result && (
        <div className="bg-white rounded-lg shadow p-6 border border-gray-200">
          <h2 className="text-xl font-semibold mb-4">
            {result === "win" ? "Speedrun Complete!" : "Run Over"}
          </h2>
          <div className="space-y-3 text-sm">
            <p><span className="font-semibold">Senators identified:</span> {reveal.senators_identified} / {reveal.senator_count}</p>
            <p><span className="font-semibold">Time:</span> {formatTime(Math.floor((new Date().getTime() - new Date(run.start_time).getTime()) / 1000))}</p>
            <p><span className="font-semibold">Correct guesses:</span> {reveal.correct_guesses}</p>
            <p><span className="font-semibold">Incorrect guesses:</span> {reveal.incorrect_guesses}</p>
            <p><span className="font-semibold">Avg guesses per correct:</span> {reveal.average_guesses}</p>
            {reveal.failed_senator && (
              <div className="mt-3 p-3 rounded-lg bg-red-50 border border-red-200">
                <p className="font-semibold text-red-800">Failed Senator:</p>
                <p className="text-sm">{reveal.failed_senator.name} ({reveal.failed_senator.state} · {reveal.failed_senator.party} · {reveal.failed_senator.chamber})</p>
              </div>
            )}
          </div>
        </div>
      )}

      {!gameOver && (
        <>
          <button
            onClick={fetchRunState}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            Refresh State
          </button>
          <button
            onClick={() => {
              setRun(null);
              setState(null);
              setGuesses([]);
              setGameOver(false);
              setResult(null);
              setReveal(null);
              setError(null);
              startRun();
            }}
            className="px-4 py-2 border border-gray-300 text-gray-900 rounded hover:bg-gray-100 transition-colors"
          >
            Start New Run
          </button>
        </>
      )}
    </div>
  );
}
