"use client";

import { cleanQuery, type ReverseResult, type SearchMode } from "@/lib/search";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/** The last few things searched on this device, newest first — a way back, not a history log. */

export interface RecentSearch {
  q: string;
  mode: SearchMode;
}

const MAX_RECENT = 8;

interface RecentStore {
  recent: RecentSearch[];
  remember: (q: string, mode: SearchMode) => void;
  forget: (q: string) => void;
  clear: () => void;
}

export const useRecentSearches = create<RecentStore>()(
  persist(
    (set) => ({
      recent: [],
      remember: (raw, mode) =>
        set((s) => {
          const q = cleanQuery(raw);
          if (!q) return s;
          const rest = s.recent.filter((r) => r.q.toLowerCase() !== q.toLowerCase());
          return { recent: [{ q, mode }, ...rest].slice(0, MAX_RECENT) };
        }),
      forget: (q) => set((s) => ({ recent: s.recent.filter((r) => r.q !== q) })),
      clear: () => set({ recent: [] }),
    }),
    {
      name: "lexy-recent-searches",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ recent: s.recent }),
    }
  )
);

/**
 * Answers to meaning searches, kept for this visit: going back from a word to its results is
 * instant and doesn't spend the daily allowance twice.
 */
const SESSION_KEY = "lexy-reverse-cache";

function readAll(): Record<string, ReverseResult> {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as Record<string, ReverseResult>) : {};
  } catch {
    return {};
  }
}

export function cachedReverse(q: string): ReverseResult | null {
  return readAll()[cleanQuery(q).toLowerCase()] ?? null;
}

export function cacheReverse(result: ReverseResult): void {
  try {
    const all = readAll();
    all[result.query.toLowerCase()] = result;
    const keys = Object.keys(all);
    for (const k of keys.slice(0, Math.max(0, keys.length - 30))) delete all[k];
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(all));
  } catch {
    // Storage full or blocked — the next visit simply asks again.
  }
}
