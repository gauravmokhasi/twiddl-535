"use client";

import { useEffect, useState, useCallback } from "react";
import { GuessInput } from "@/components/game/GuessInput";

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
  const [phase, setPhase] = useState<"landing" | "active" | "complete">("landing");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [timer, setTimer] = useState(0);

  const formatTime = useCallback((seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  }, []);

  useEffect(() => {
    if (phase === "active" && run && !gameOver) {
      const id = setInterval(() => {
        const now = Date.now();
        const start = new Date(run.start_time).getTime();
        setTimer(Math.floor((now - start) / 1000));
      }, 1000);
      return () => clearInterval(id);
    }
  }, [phase, run, gameOver]);

  useEffect(() => {
    if (guessInput.length >= 1) {
      const id = setTimeout(async () => {
        try {
          const res = await fetch(`/api/game/autocomplete?q=${encodeURIComponent(guessInput)}`);
          const data = await res.json();
          if (!res.ok) {
            console.error("[speedrun] autocomplete request failed", { status: res.status });
          }
          setAutocompleteResults(data.results || []);
          setAutocompleteOpen(true);
        } catch (err) {
          console.error("[speedrun] autocomplete request error", err instanceof Error ? err.message : String(err));
          setAutocompleteResults([]);
        }
      }, 250);
      return () => clearTimeout(id);
    } else {
      setAutocompleteResults([]);
      setAutocompleteOpen(false);
    }
  }, [guessInput]);

  useEffect(() => {
    if (phase === "landing") {
      fetchRunState();
    }
  }, [phase]);

  // -- Landing phase --
  if (phase === "landing") {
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
            Senate Speedrun
          </h1>
          <p className="text-lg sm:text-xl text-ink-soft max-w-2xl mx-auto leading-relaxed mb-10">
            How many U.S. Senators can you identify? Four guesses per Senator.
            One continuous clock. A fourth incorrect guess ends the run.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 max-w-md mx-auto mb-12">
            <div className="border border-border p-4 rounded-none bg-surface">
              <span className="font-serif text-2xl font-bold text-ink block mb-1">4</span>
              <span className="text-[11px] font-mono text-muted uppercase tracking-wider">Guesses per Senator</span>
            </div>
            <div className="border border-border p-4 rounded-none bg-surface">
              <span className="font-serif text-2xl font-bold text-ink block mb-1">1</span>
              <span className="text-[11px] font-mono text-muted uppercase tracking-wider">Clock for the entire run</span>
            </div>
            <div className="border border-border p-4 rounded-none bg-surface">
              <span className="font-serif text-2xl font-bold text-ink block mb-1">10 / 30 / 60 / 100</span>
              <span className="text-[11px] font-mono text-muted uppercase tracking-wider">Identification milestones</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 justify-center max-w-md mx-auto mb-12">
            <button
              onClick={handleStartRun}
              disabled={loading}
              className="flex flex-col items-center justify-center gap-2 px-8 py-5 bg-ink text-surface rounded-none font-serif text-xl font-semibold border border-ink hover:bg-accent hover:text-surface hover:border-accent transition-colors active:scale-95 disabled:opacity-50"
            >
              <span className="text-accent">Start Speedrun</span>
              <span className="text-xs font-mono text-ink-soft mt-1">{loading ? "Starting..." : "Begin your run"}</span>
            </button>
          </div>

          <div className="mt-8 flex gap-6 justify-center text-xs font-mono text-muted tracking-widest uppercase">
            <span className="hover:text-accent transition-colors">How to play</span>
            <span className="border-l border-border pl-4">Leaderboards</span>
          </div>

          <div className="mt-12 max-w-2xl mx-auto px-6 border-t border-border pt-8">
            <h3 className="text-[11px] font-mono font-bold uppercase tracking-widest text-muted mb-4">
              How to play
            </h3>
            <div className="space-y-4 text-sm text-ink-soft leading-relaxed">
              <div className="flex gap-3 items-start">
                <span className="w-5 h-5 rounded border border-border flex items-center justify-center text-[11px] font-bold text-ink font-mono shrink-0">1</span>
                <div>A Senator&apos;s official photograph appears.</div>
              </div>
              <div className="flex gap-3 items-start">
                <span className="w-5 h-5 rounded border border-border flex items-center justify-center text-[11px] font-bold text-ink font-mono shrink-0">2</span>
                <div>Identify the Senator using the autocomplete input.</div>
              </div>
              <div className="flex gap-3 items-start">
                <span className="w-5 h-5 rounded border border-border flex items-center justify-center text-[11px] font-bold text-ink font-mono shrink-0">3</span>
                <div>Each incorrect guess reveals clue feedback.</div>
              </div>
              <div className="flex gap-3 items-start">
                <span className="w-5 h-5 rounded border border-border flex items-center justify-center text-[11px] font-bold text-ink font-mono shrink-0">4</span>
                <div>Identify the Senator within four guesses to advance.</div>
              </div>
              <div className="flex gap-3 items-start">
                <span className="w-5 h-5 rounded border border-border flex items-center justify-center text-[11px] font-bold text-ink font-mono shrink-0">5</span>
                <div>A fourth incorrect guess ends the run.</div>
              </div>
            </div>
          </div>

          <nav className="mt-auto flex gap-8 justify-center text-xs font-mono text-muted tracking-widest uppercase py-8">
            <span className="hover:text-accent transition-colors">Daily Challenge</span>
            <span className="border-l border-border pl-4">Speedrun</span>
            <span className="hover:text-accent transition-colors">Leaderboards</span>
          </nav>
        </header>
      </div>
    );
  }
  // -- Active game --
  const currentSenator = run?.current_senator;
  const isGameOver = gameOver || (state?.has_session && state?.run_ended);

  if (phase === "active") {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col safe-area-bottom">
        <header className="px-6 sm:px-12 py-4 border-b border-border bg-surface sticky top-0 z-10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="font-serif text-xl font-bold text-ink tracking-tight">TWIDDL<span className="text-accent">535</span></span>
              <span className="text-[10px] font-mono text-muted uppercase tracking-wider">Speedrun</span>
            </div>
            <div className="text-right hidden sm:block">
              <div className="text-[10px] font-mono text-muted uppercase tracking-wider">Time</div>
              <div className="font-mono text-2xl font-bold text-ink">{formatTime(timer)}</div>
            </div>
          </div>
        </header>

        <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-6">
          <div className="max-w-sm w-full">
            <div className="flex items-center justify-between mb-6">
              <div className="text-right">
                <div className="text-[10px] font-mono text-muted uppercase tracking-wider">Time elapsed</div>
                <div className="font-mono text-2xl font-bold text-ink">{formatTime(timer)}</div>
              </div>
              <div className="flex-1"></div>
              <div className="text-right">
                <div className="text-[10px] font-mono text-muted uppercase tracking-wider">Progress</div>
                <div className="font-serif text-xl font-bold text-ink">
                  {state?.identified_count ?? 0} / {run?.senator_count ?? 0}
                </div>
              </div>
            </div>

            <div className="relative mb-8">
              {currentSenator?.photo_url && (
                <img
                  src={currentSenator.photo_url}
                  alt={`${currentSenator.name} official photo`}
                  className="w-48 h-60 sm:w-64 sm:h-80 object-cover rounded-none border border-border shadow-lg"
                  loading="eager"
                  decoding="async"
                />
              )}
              {!currentSenator?.photo_url && (
                <div className="w-48 h-60 sm:w-64 sm:h-80 rounded-none border border-border bg-surface-muted flex items-center justify-center">
                  <span className="text-muted text-sm font-mono">No photo</span>
                </div>
              )}
              <div className="absolute -bottom-3 left-1/2 -translate-x-1/2">
                <h3 className="font-serif text-2xl sm:text-3xl font-bold text-ink px-3 py-1 bg-surface border border-border rounded-none">
                  {currentSenator?.name ?? "Senator"}
                </h3>
              </div>
            </div>
            {!gameOver && (
              <GuessInput
                value={guessInput}
                onChange={(e) => setGuessInput(e.target.value)}
                results={autocompleteResults}
                open={autocompleteOpen}
                onResultSelect={handleSelectPolitician}
                disabled={guesses.length >= 4}
                placeholder="Guess the Senator..."
              />
            )}

            {guesses.length > 0 && (
              <div className="mt-6 space-y-3">
                <h4 className="text-[10px] font-mono font-bold uppercase tracking-widest text-muted mb-3">
                  Clue feedback
                </h4>
                <div className="space-y-2">
                  {guesses.map((g, i) => (
                    <div key={i} className="flex items-start gap-3 p-3 rounded-none border border-border bg-surface">
                      <span className="w-5 text-center font-mono text-sm text-muted-soft shrink-0">{g.guess_number}</span>
                      <div className="grid grid-cols-5 gap-1 w-full text-xs font-medium">
                        <span className={`px-2 py-1 rounded-none border text-[10px] font-mono font-medium uppercase tracking-wider ${g.state.color === "correct" ? "bg-correct-soft text-correct border border-correct" : g.state.color === "close" ? "bg-close-soft text-close border border-close" : "bg-neutral-soft text-neutral border border-neutral"}`}>
                          {g.state.detail}
                        </span>
                        <span className={`px-2 py-1 rounded-none border text-[10px] font-mono font-medium uppercase tracking-wider ${g.party.color === "correct" ? "bg-correct-soft text-correct border border-correct" : g.party.color === "close" ? "bg-close-soft text-close border border-close" : "bg-neutral-soft text-neutral border border-neutral"}`}>
                          {g.party.match ? "Same party" : "Different party"}
                        </span>
                        <span className={`px-2 py-1 rounded-none border text-[10px] font-mono font-medium uppercase tracking-wider ${g.age.color === "correct" ? "bg-correct-soft text-correct border border-correct" : g.age.color === "close" ? "bg-close-soft text-close border border-close" : "bg-neutral-soft text-neutral border border-neutral"}`}>
                          {g.age.direction} {g.age.yearsDifference}y
                        </span>
                        <span className={`px-2 py-1 rounded-none border text-[10px] font-mono font-medium uppercase tracking-wider ${g.senate_tenure.color === "correct" ? "bg-correct-soft text-correct border border-correct" : g.senate_tenure.color === "close" ? "bg-close-soft text-close border border-close" : "bg-neutral-soft text-neutral border border-neutral"}`}>
                          {g.senate_tenure.direction} {g.senate_tenure.yearsDifference}y
                        </span>
                        <span className={`px-2 py-1 rounded-none border text-[10px] font-mono font-medium uppercase tracking-wider ${g.gender.color === "correct" ? "bg-correct-soft text-correct border border-correct" : g.gender.color === "close" ? "bg-close-soft text-close border border-close" : "bg-neutral-soft text-neutral border border-neutral"}`}>
                          {g.gender.match ? "Same gender" : "Different gender"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {error && (
              <div className="mt-4 p-3 rounded-none border border-incorrect bg-incorrect-soft text-incorrect text-sm">
                {error}
              </div>
            )}
            {gameOver && (
              <button
                onClick={handleNewRun}
                className="w-full px-5 py-3 border border-border rounded-none font-serif text-xl font-semibold text-ink bg-surface hover:bg-accent-soft hover:text-accent transition-colors active:scale-95 mt-6"
              >
                Start new run
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
  // -- Complete phase --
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
          {result === "win" ? "Speedrun complete!" : "Run over"}
        </h1>
        <p className="text-lg sm:text-xl text-ink-soft max-w-2xl mx-auto leading-relaxed mb-10">
          You identified {reveal?.senators_identified ?? 0} of {reveal?.senator_count ?? 0} Senators
          in {formatTime(Math.floor((new Date().getTime() - new Date(run?.start_time ?? 0).getTime()) / 1000))}.
        </p>

        {reveal?.failed_senator && (
          <div className="max-w-md mx-auto mb-10 border border-incorrect bg-incorrect-soft rounded-none p-6">
            <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-incorrect mb-3">
              Failed Senator
            </h3>
            <div className="flex items-center gap-4">
              {reveal.failed_senator.photo_url && (
                <img
                  src={reveal.failed_senator.photo_url}
                  alt={reveal.failed_senator.name}
                  className="w-16 h-20 object-cover rounded-none border border-border"
                />
              )}
              <div className="flex-1 text-left">
                <p className="font-serif text-lg font-bold text-ink">{reveal.failed_senator.name}</p>
                <p className="text-[11px] font-mono text-muted uppercase tracking-wider">
                  {reveal.failed_senator.state} · {reveal.failed_senator.party} · {reveal.failed_senator.chamber}
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 max-w-md mx-auto mb-12">
          <div className="p-5 rounded-none border border-border bg-surface">
            <p className="text-[11px] font-mono text-muted uppercase tracking-wider mb-2">Senators identified</p>
            <p className="font-serif text-3xl font-bold text-ink">{reveal?.senators_identified ?? 0}</p>
          </div>
          <div className="p-5 rounded-none border border-border bg-surface">
            <p className="text-[11px] font-mono text-muted uppercase tracking-wider mb-2">Total time</p>
            <p className="font-serif text-3xl font-bold text-ink">{formatTime(Math.floor((new Date().getTime() - new Date(run?.start_time ?? 0).getTime()) / 1000))}</p>
          </div>
        </div>

        <button
          onClick={handleNewRun}
          className="flex flex-col items-center justify-center gap-2 px-8 py-5 bg-ink text-surface rounded-none font-serif text-xl font-semibold border border-ink hover:bg-accent hover:text-surface hover:border-accent transition-colors active:scale-95"
        >
          <span className="text-accent">Run again</span>
          <span className="text-xs font-mono text-ink-soft mt-1">Start a new speedrun</span>
        </button>

        <nav className="mt-12 flex gap-8 justify-center text-xs font-mono text-muted tracking-widest uppercase">
          <span className="hover:text-accent transition-colors">Daily Challenge</span>
          <span className="border-l border-border pl-4">Speedrun</span>
          <span className="hover:text-accent transition-colors">Leaderboards</span>
        </nav>
      </header>
    </div>
  );
  // -- Handlers --
  async function handleStartRun() {
    setError(null);
    setLoading(true);
    try {
      await ensureGuestSession();
      const res = await fetch("/api/speedrun/start", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to start run.");
      setRun(data);
      setPhase("active");
      await fetchRunState();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start run. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function ensureGuestSession() {
    try {
      await fetch("/api/guest/session", { method: "POST" });
    } catch {
      // Session may already exist (cookie set — that's fine.)
    }
  }

  async function fetchRunState() {
    try {
      const res = await fetch("/api/speedrun/state");
      const data = await res.json();
      setState(data);
      if (data.has_session && data.run_id) {
        setRun({
          run_id: data.run_id,
          senator_count: data.senator_count,
          start_time: data.start_time,
          current_senator: data.current_senator,
        });
        setGuesses([]);
        setGameOver(false);
        setResult(null);
        setReveal(null);
        setPhase("active");
      }
    } catch {
      // Ignore state fetch errors during landing
    }
  }

  async function handleNewRun() {
    setRun(null);
    setState(null);
    setGuesses([]);
    setGameOver(false);
    setResult(null);
    setReveal(null);
    setError(null);
    setPhase("landing");
  }

  async function handleSelectPolitician(politician: any) {
    if (gameOver) return;
    setGuessInput("");
    setAutocompleteResults([]);
    setAutocompleteOpen(false);
    setError(null);
    try {
      const res = await fetch("/api/speedrun/guess", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ run_id: run!.run_id, politician_id: politician.id }),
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
        setPhase("complete");
      } else {
        await fetchRunState();
      }
    } catch {
      setError("Guess failed. Please try again.");
    }
  }
}