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
  const [photoClueVisible, setPhotoClueVisible] = useState(false);

  useEffect(() => {
    ensureGuestSession();
    loadPuzzle();
  }, []);

  async function ensureGuestSession() {
    try {
      await fetch("/api/guest/session", { method: "POST" });
    } catch {
      // Session may already exist (cookie set) — that's fine.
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
        setPhotoClueVisible(true);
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
    return <p className="text-center text-gray-500">Loading...</p>;
  }
  if (!puzzle) {
    return <p className="text-center text-gray-500">Loading puzzle...</p>;
  }
  if (!puzzle.has_puzzle) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-600 mb-4">No daily puzzle published for today.</p>
        <p className="text-sm text-gray-500">
          Check back later or try Senate Speedrun.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <>
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold mb-4">
              Daily Puzzle — {puzzle.puzzle_date}
            </h2>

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
              <div className="rounded-md bg-red-50 p-3 text-red-700 text-sm">
                {error}
              </div>
            )}

            {gameOver && result && (
              <div className="rounded-md bg-green-50 p-4 text-green-800 text-sm font-medium">
                {result === "win"
                  ? `Congratulations! You won in ${guesses.length} guess${
                      guesses.length === 1 ? "" : "es"
                    }.`
                  : "Game over. The answer will be revealed below."}
              </div>
            )}
          </div>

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
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
            >
              Reveal Answer
            </button>
          )}
        </>
      </div>
    );
}
