"use client";

import { useEffect, useState, useCallback } from "react";
import { Speedrun } from "@/components/speedrun/Speedrun";

export default function SpeedrunPage() {
  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <header className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight">Twiddl535 — Senate Speedrun</h1>
          <p className="text-gray-600 mt-2">
            Identify as many U.S. Senators as you can, four guesses each.
          </p>
        </header>
        <Speedrun />
      </div>
    </div>
  );
}
