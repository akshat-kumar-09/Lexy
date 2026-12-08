"use client";

import type { GameRecord } from "@/lib/wordGame";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/** Words rated beyond this many, without a game, stop counting. */
const MAX_RATED = 60;
const MAX_GAMES = 60;

interface WordGameStore {
  /** Words rated in Deep Dive since the last game, oldest first, by lowercase key. */
  rated: string[];
  best: number;
  /** Newest first. */
  games: GameRecord[];
  noteRated: (word: string) => void;
  /** A game is finished: its ten are spent, and the score is kept. */
  finish: (spent: string[], record: GameRecord) => void;
}

const strings = (v: unknown, max: number): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "").slice(0, max) : [];

export const useWordGame = create<WordGameStore>()(
  persist(
    (set) => ({
      rated: [],
      best: 0,
      games: [],
      noteRated: (word) =>
        set((s) => {
          const k = word.trim().toLowerCase();
          if (!k || s.rated.includes(k)) return s;
          return { rated: [...s.rated, k].slice(-MAX_RATED) };
        }),
      finish: (spent, record) =>
        set((s) => {
          const gone = new Set(spent.map((w) => w.trim().toLowerCase()));
          return {
            rated: s.rated.filter((k) => !gone.has(k)),
            best: Math.max(s.best, record.score),
            games: [record, ...s.games].slice(0, MAX_GAMES),
          };
        }),
    }),
    {
      name: "lexy-word-game",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<WordGameStore>;
        const games = Array.isArray(p.games)
          ? p.games
              .filter((g): g is GameRecord => Boolean(g && typeof g === "object" && typeof (g as GameRecord).score === "number"))
              .map((g) => ({ ...g, words: strings(g.words, 10), stars: Array.isArray(g.stars) ? g.stars.filter((n) => typeof n === "number") : [] }))
              .slice(0, MAX_GAMES)
          : [];
        return {
          ...current,
          rated: strings(p.rated, MAX_RATED).map((k) => k.trim().toLowerCase()),
          best: typeof p.best === "number" && Number.isFinite(p.best) ? Math.max(0, p.best) : 0,
          games,
        };
      },
    }
  )
);
