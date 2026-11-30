"use client";

import { Game } from "@/components/game/Game";

export default function DailyPage() {
  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <header className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight">Twiddl535</h1>
          <p className="text-gray-600 mt-2">
            A daily guessing game about members of the U.S. Congress.
          </p>
        </header>
        <Game />
      </div>
    </div>
  );
}