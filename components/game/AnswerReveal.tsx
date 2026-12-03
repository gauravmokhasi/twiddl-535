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
    <button
      onClick={handleShare}
      disabled={shared}
      className="flex items-center justify-center gap-2 w-full px-5 py-3 border border-border rounded-none font-serif text-xl font-semibold text-ink bg-surface hover:bg-accent-soft hover:text-accent transition-colors active:scale-95"
    >
      {shared ? (
        <>
          <span className="text-[10px] font-mono">Copied</span>
          <span className="text-[10px]">·</span>
          <span className="text-[10px] font-mono">Share again</span>
        </>
      ) : (
        <>
          <span className="text-[10px] font-mono">Share result</span>
          <span className="w-3 h-3 border border-current rounded-full shrink-0"></span>
        </>
      )}
    </button>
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
  const won = result === "win";
  const photoUrl = reveal?.reveal_data?.photo_url;
  const facts = reveal?.reveal_data?.facts ?? [];

  return (
    <div className="mt-8 rounded-none border border-border bg-surface overflow-hidden">
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-0">
        <div
          className="sm:col-span-4 p-6 sm:p-8 flex flex-col justify-between border-r border-border bg-surface-muted"
        >
          <div>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-ink mb-2 tracking-tight">
              {won ? "You nailed it." : "The answer was"}
            </h2>
            <p className="font-serif text-xl font-semibold text-ink mb-4">
              {reveal?.answer?.name ?? "Unknown"}
            </p>
            <p className="text-[11px] font-mono text-muted uppercase tracking-wider mb-6">
              {reveal?.reveal_data?.state} ·
              {reveal?.reveal_data?.party} ·
              {reveal?.reveal_data?.chamber}
            </p>
          </div>
          {photoUrl ? (
            <img
              src={photoUrl}
              alt={`${reveal?.answer?.name} official photo`}
              className="w-full h-48 object-cover"
              loading="eager"
              decoding="async"
            />
          ) : null}
        </div>
        <div className="sm:col-span-8 p-6 sm:p-8">
          <div className="flex items-end justify-between mb-6">
            <div className="text-right">
              <p className="text-[11px] font-mono text-muted uppercase tracking-wider mb-1">
                Guesses used
              </p>
              <p className="font-serif text-3xl font-bold text-ink">
                {guessCount} / 6
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-mono text-muted uppercase tracking-wider mb-1">
                Photo clue
              </p>
              <p className={`font-mono text-sm ${
                reveal?.used_photo_clue ? "text-close" : "text-correct"
              }`}>
                {reveal?.used_photo_clue ? "Used" : "Not used"}
              </p>
            </div>
          </div>

          <div className="mb-6">
            <h4 className="text-[11px] font-mono font-bold uppercase tracking-wider text-muted mb-3">
              About {reveal?.answer?.name}
            </h4>
            <ul className="space-y-3 text-sm text-ink-soft leading-relaxed">
              {facts.map((f: any, i: number) => (
                <li key={i} className="flex gap-2">
                  <span className="shrink-0 text-accent font-bold">•</span>
                  <span>{f.fact_text}</span>{" "}
                  <a
                    href={f.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[10px] font-mono text-accent hover:text-accent-hover underline underline-offset-4"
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