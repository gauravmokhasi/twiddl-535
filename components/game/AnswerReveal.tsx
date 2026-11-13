"use client";

import { useState } from "react";

interface ShareButtonProps {
  gameUrl: string;
}

function ShareButton({ gameUrl }: ShareButtonProps) {
  const [shared, setShared] = useState(false);

  async function handleShare() {
    const payload = {
      title: "Twiddl535 — Daily Congress Guess",
      text: "I completed today's Twiddl535 puzzle!",
      url: gameUrl,
    };

    if (typeof navigator !== "undefined" && (navigator as any).share) {
      try {
        await (navigator as any).share(payload);
        setShared(true);
      } catch {
        // User cancelled or error
      }
    } else {
      try {
        await navigator.clipboard.writeText(gameUrl);
        setShared(true);
      } catch {
        setShared(true);
      }
    }
  }

  return (
    <div className="mt-6">
      <button
        onClick={handleShare}
        className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
        disabled={shared}
      >
        {shared ? "Shared!" : "Share Result"}
      </button>
    </div>
  );
}

interface AnswerRevealProps {
  reveal: any;
  result: "win" | "loss";
  guessCount: number;
  gameUrl: string;
}

export function AnswerReveal({
  reveal,
  result,
  guessCount,
  gameUrl,
}: AnswerRevealProps) {
  return (
    <div className="mt-8 bg-white rounded-lg shadow p-6 border border-gray-200">
      <h2 className="text-xl font-semibold mb-4">
        {result === "win" ? "You Win!" : "Answer Revealed"}
      </h2>

      <div className="flex items-start gap-6">
        {reveal.reveal_data.photo_url && (
          <img
            src={reveal.reveal_data.photo_url}
            alt={`${reveal.answer.name} official photo`}
            className="w-48 h-60 object-cover rounded-lg shadow-md"
            loading="eager"
            decoding="async"
          />
        )}

        <div className="flex-1">
          <h3 className="text-2xl font-bold">{reveal.answer.name}</h3>
          <p className="text-gray-600 mb-4">
            {reveal.reveal_data.state} ·
            {reveal.reveal_data.party} ·
            {reveal.reveal_data.chamber}
          </p>

          <div className="mb-4">
            <p className="text-sm font-medium text-gray-500 mb-1">
              Guesses used: {guessCount} / 6
            </p>
            <p className="text-sm">
              Photo clue used:{" "}
              <span
                className={
                  reveal.used_photo_clue ? "text-orange-600" : "text-green-600"
                }
              >
                {reveal.used_photo_clue ? "Yes" : "No"}
              </span>
            </p>
          </div>

          <div className="mb-6">
            <h4 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-2">
              About {reveal.answer.name}
            </h4>
            <ul className="space-y-2 text-sm text-gray-700">
              {reveal.reveal_data.facts.map((f: any, i: number) => (
                <li key={i} className="flex gap-2">
                  <span className="text-blue-600">•</span>
                  <span>{f.fact_text}</span>{" "}
                  <a
                    href={f.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-blue-600 hover:underline"
                  >
                    [source]
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <ShareButton gameUrl={gameUrl} />
        </div>
      </div>
    </div>
  );
}