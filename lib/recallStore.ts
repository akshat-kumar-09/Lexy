"use client";

import { scheduleRecall, type RecallItem, type RecallMemo } from "@/lib/recall";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/**
 * Recall lives on this device: when each kept word comes back, and today's sentences.
 * The sentences are pieces of people's lives, so they stay out of cloud sync.
 */

export interface RecallSession {
  /** Local date, YYYY-MM-DD. */
  date: string;
  items: RecallItem[];
  /** Checked by Lexy (or skipped) — the session is over for today. */
  done: boolean;
}

interface RecallStore {
  /** When each kept word comes back, by its lowercase key. */
  memos: Record<string, RecallMemo>;
  session: RecallSession | null;
  start: (date: string, words: string[]) => void;
  setSentence: (word: string, sentence: string) => void;
  /** Lexy's read of the sentences (or none, if skipped), and when each word comes back next. */
  finish: (items: RecallItem[], ratings: Record<string, number>) => void;
}

/** Earlier versions of Lexy kept the schedule inside "Today" — bring it along once. */
function legacyMemos(): Record<string, RecallMemo> {
  try {
    const raw = localStorage.getItem("lexy-today");
    const parsed = raw ? (JSON.parse(raw) as { state?: { recall?: unknown } }) : null;
    const memos = parsed?.state?.recall;
    return memos && typeof memos === "object" ? (memos as Record<string, RecallMemo>) : {};
  } catch {
    return {};
  }
}

export const useRecall = create<RecallStore>()(
  persist(
    (set) => ({
      memos: {},
      session: null,
      start: (date, words) =>
        set((s) =>
          s.session?.date === date && (s.session.done || s.session.items.some((i) => i.sentence.trim()))
            ? s
            : { session: { date, items: words.map((word) => ({ word, sentence: "" })), done: false } }
        ),
      setSentence: (word, sentence) =>
        set((s) =>
          s.session
            ? {
                session: {
                  ...s.session,
                  items: s.session.items.map((i) => (i.word === word ? { word: i.word, sentence } : i)),
                },
              }
            : s
        ),
      finish: (items, ratings) =>
        set((s) => {
          if (!s.session) return s;
          const memos = { ...s.memos };
          for (const it of items) {
            if (!it.sentence.trim()) continue;
            const key = it.word.toLowerCase();
            memos[key] = scheduleRecall(memos[key], ratings[key] ?? 7, s.session.date, it.verdict);
          }
          return { memos, session: { ...s.session, items, done: true } };
        }),
    }),
    {
      name: "lexy-recall",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ memos: s.memos, session: s.session }),
      merge: (saved, current) => {
        const s = (saved && typeof saved === "object" ? saved : null) as Partial<RecallStore> | null;
        const memos = s?.memos && typeof s.memos === "object" ? s.memos : legacyMemos();
        const session = s?.session && typeof s.session === "object" && Array.isArray(s.session.items) ? s.session : null;
        return { ...current, memos, session };
      },
    }
  )
);
