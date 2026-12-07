"use client";

import { useEffect, useState } from "react";
import { GuessInput } from "./GuessInput";
import { GuessHistory } from "./GuessHistory";
import { AnswerReveal } from "./AnswerReveal";

export function Game() {
  const [puzzle, setPuzzle] = useState<any>(null);
  const [gameState, setGameState] = useState<any>(null);
  const [guessInput, setGuessInput] = useState("");
  const [autocompleteResults, setAutocompleteResults] = useState<any[]>([]);
  const [autocompleteOpen, setAutocompleteOpen] = useState(false);
  const [guesses, setGuesses] = useState<any[]>([]);
  const [gameOver, setGameOver] = useState(false);
  const [result, setResult] = useState<"win" | "loss" | null>(null);
  const [reveal, setReveal] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    ensureGuestSession();
    loadPuzzle();
  }, []);

  async function ensureGuestSession() {
    try {
      await fetch("/api/guest/session", { method: "POST" });
    } catch {
      // Session may already exist (cookie set) ... that's fine.
    }
  }

  async function loadPuzzle() {
    try {
      setLoading(true);
      const res = await fetch("/api/game/puzzle");
      const data = await res.json();
      setPuzzle(data);
      if (data.has_puzzle) {
        setGameState(data.game_state);
      }
    } catch {
      setError("Failed to load puzzle. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (guessInput.length >= 1) {
      timer = setTimeout(async () => {
        try {
          const res = await fetch(
            `/api/game/autocomplete?q=${encodeURIComponent(guessInput)}`
          );
          const data = await res.json();
          setAutocompleteResults(data.results || []);
          setAutocompleteOpen(true);
        } catch {
          setAutocompleteResults([]);
        }
      }, 250);
    } else {
      setAutocompleteResults([]);
      setAutocompleteOpen(false);
    }
    return () => clearTimeout(timer);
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
      const res = await fetch("/api/game/guess", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ politician_id: politicianId }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Guess failed. Please try again.");
        return;
      }

      setGuesses((prev) => [
        ...prev,
        { ...data.feedback, guess_number: data.guess_number },
      ]);
      setGameState((prev: any) => ({
        ...prev,
        guesses_used: data.total_guesses,
        photo_clue_used: data.photo_clue_revealed,
        game_over: data.game_over,
      }));

      if (data.photo_clue_revealed) {
        // photo clue revealed
      }

      if (data.game_over) {
        setGameOver(true);
        setResult(data.result ?? null);
        if (data.result) {
          await loadReveal();
        }
      }
    } catch {
      setError("Guess failed. Please try again.");
    }
  }

  async function loadReveal() {
    try {
      const res = await fetch("/api/game/finalize");
      const data = await res.json();
      setReveal(data);
    } catch {
      // Finalize may be handled by the guess response
    }
  }

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <p className="text-muted font-mono text-sm tracking-widest uppercase">
          Loading puzzle...
        </p>
      </div>
    );
  }
  if (!puzzle) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <p className="text-muted font-mono text-sm tracking-widest uppercase">
          Loading puzzle...
        </p>
      </div>
    );
  }
  if (!puzzle.has_puzzle) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center py-20 text-center px-6">
        <h2 className="font-serif text-2xl sm:text-3xl font-bold text-ink mb-3">
          No puzzle today
        </h2>
        <p className="text-muted-soft text-sm max-w-xs mx-auto">
          No daily puzzle has been published for today. Check back tomorrow
          or try Senate Speedrun.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8 px-6 sm:px-12 safe-area-bottom">
      <header className="mb-2">
        <div className="flex items-center justify-between mb-3">
          <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-muted">
            Daily Puzzle
          </span>
          <span className="text-[10px] font-mono text-muted-soft">
            {puzzle.puzzle_date}
          </span>
        </div>
        <h2 className="font-serif text-xl sm:text-2xl font-bold text-ink tracking-tight">
          Today&apos;s mystery member of Congress
        </h2>
      </header>

      <article className="rounded-none border border-border bg-surface overflow-hidden">
        {!gameOver && (
          <GuessInput
            value={guessInput}
            onChange={(e) => setGuessInput(e.target.value)}
            results={autocompleteResults}
            open={autocompleteOpen}
            onResultSelect={handleSelectPolitician}
            disabled={guesses.length >= 6}
            placeholder="Search for a member of Congress..."
          />
        )}

        {guesses.length > 0 && (
          <GuessHistory guesses={guesses} />
        )}

        {error && (
          <div className="p-4 rounded-none border border-incorrect bg-incorrect-soft text-incorrect text-sm">
            {error}
          </div>
        )}

        {gameOver && result && (
          <div className="p-5 border-t border-border bg-surface-muted">
            <p className="font-serif text-lg font-semibold text-ink">
              {result === "win"
                ? "You nailed it in " + guesses.length + " guess" + (guesses.length === 1 ? "" : "es") + "."
                : "Game over ... the answer is revealed below."}
            </p>
          </div>
        )}

        {gameOver && reveal && result && (
          <AnswerReveal
            reveal={reveal}
            result={result}
            guessCount={guesses.length}
            gameUrl={typeof window !== "undefined" ? window.location.href : ""}
          />
        )}

        {gameOver && !reveal && (
          <button
            onClick={loadReveal}
            className="w-full px-5 py-3 border border-border rounded-none font-serif text-xl font-semibold text-ink bg-surface hover:bg-accent-soft hover:text-accent transition-colors active:scale-95"
          >
            Reveal answer
          </button>
        )}
      </article>
    </div>
  );
}



