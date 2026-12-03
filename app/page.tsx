"use client";

import Link from "next/link";

const navLinks = [
  { href: "/game", label: "Daily Challenge" },
  { href: "/speedrun", label: "Senate Speedrun" },
  { href: "/speedrun/leaderboards", label: "Leaderboards" },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col safe-area-bottom">
      <header className="flex-1 flex flex-col justify-center py-12 px-6 sm:py-20 sm:px-12 text-center">
        <div className="inline-flex items-center gap-2 mb-6">
          <span
            className="font-serif text-2xl font-semibold tracking-tighter text-ink flex items-center gap-1"
          >
            TWIDDL
            <span className="text-accent">535</span>
          </span>
        </div>
        <h1 className="font-serif text-5xl sm:text-6xl font-bold tracking-tight text-ink mb-4 leading-tight">
          Know Congress? Prove it.
        </h1>
        <p className="text-lg sm:text-xl text-ink-soft max-w-2xl mx-auto leading-relaxed mb-10">
          A daily guessing game about members of the United States Congress.
          Identify a mystery member through clues, deduction, and recognition.
        </p>

        <div className="flex flex-col sm:flex-row gap-4 justify-center max-w-md mx-auto">
          <Link
            href="/game"
            className="flex flex-col items-center justify-center gap-2 px-8 py-5 bg-ink text-surface rounded-none font-serif text-xl font-semibold border border-ink hover:bg-accent hover:text-surface hover:border-accent transition-colors active:scale-95"
          >
            <span className="text-accent">Daily Challenge</span>
            <span className="text-xs font-mono text-ink-soft mt-1">6 guesses · clues revealed</span>
          </Link>
          <Link
            href="/speedrun"
            className="flex flex-col items-center justify-center gap-2 px-8 py-5 bg-surface text-ink rounded-none font-serif text-xl font-semibold border border-ink hover:bg-accent hover:text-surface hover:border-accent transition-colors active:scale-95"
          >
            <span className="text-accent">Senate Speedrun</span>
            <span className="text-xs font-mono text-ink-soft mt-1">4 guesses per senator · one clock</span>
          </Link>
        </div>

        <nav className="mt-12 flex gap-8 justify-center text-xs font-mono text-muted tracking-widest uppercase">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="hover:text-accent transition-colors"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </header>
    </div>
  );
}