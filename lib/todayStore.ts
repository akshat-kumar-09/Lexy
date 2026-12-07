"use client";

import {
  markDone,
  newDay,
  normalizeDay,
  scheduleRecall,
  type Dare,
  type RecallItem,
  type RecallMemo,
  type TodayDay,
  type TodayStep,
} from "@/lib/today";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/**
 * Today lives on this device only, like Your voice: the stories are pieces of people's lives,
 * so they stay out of cloud sync and the server keeps none of them.
 */

const MAX_DAYS = 400;

export interface MoonIntention {
  /** The local date of the new moon that began the cycle. */
  cycle: string;
  text: string;
}

interface TodayStore {
  /** Newest first. */
  days: TodayDay[];
  /** When each kept word comes back, by its lowercase key. */
  recall: Record<string, RecallMemo>;
  /** What they want to be able to say by the end of each moon. Newest first. */
  intentions: MoonIntention[];
  /** The names they gave their constellations, by the Monday that starts the week. */
  names: Record<string, string>;
  /** Start today, with the words that come back. Does nothing if today has begun. */
  begin: (date: string, recall: string[]) => void;
  /** Words arrived after today began (a sync, say): bring them back, if nothing's written yet. */
  refreshRecall: (date: string, recall: string[]) => void;
  done: (date: string, step: TodayStep) => void;
  setSentence: (date: string, word: string, sentence: string) => void;
  /** Lexy's read of today's sentences, and when each word comes back next. */
  checked: (date: string, items: RecallItem[], ratings: Record<string, number>) => void;
  setDare: (date: string, dare: Dare) => void;
  /** Did they do a day's dare, and what happened. */
  tell: (date: string, didIt: boolean, story?: string) => void;
  /** Close the day: how much they want tomorrow, and the star lands. */
  finish: (date: string, excitement: number) => void;
  intend: (cycle: string, text: string) => void;
  nameWeek: (week: string, name: string) => void;
}

function update(days: TodayDay[], date: string, f: (d: TodayDay) => TodayDay): TodayDay[] {
  return days.map((d) => (d.date === date ? f(d) : d));
}

export const useToday = create<TodayStore>()(
  persist(
    (set) => ({
      days: [],
      recall: {},
      intentions: [],
      names: {},
      begin: (date, recall) =>
        set((s) =>
          s.days.some((d) => d.date === date)
            ? s
            : { days: [newDay(date, recall), ...s.days].sort((a, b) => b.date.localeCompare(a.date)).slice(0, MAX_DAYS) }
        ),
      refreshRecall: (date, recall) =>
        set((s) => ({
          days: update(s.days, date, (d) =>
            d.recall.some((r) => r.sentence.trim()) || d.done.includes("recall")
              ? d
              : { ...d, recall: recall.map((word) => ({ word, sentence: "" })) }
          ),
        })),
      done: (date, step) => set((s) => ({ days: update(s.days, date, (d) => markDone(d, step)) })),
      setSentence: (date, word, sentence) =>
        set((s) => ({
          days: update(s.days, date, (d) => ({
            ...d,
            recall: d.recall.map((r) => (r.word === word ? { word: r.word, sentence } : r)),
          })),
        })),
      checked: (date, items, ratings) =>
        set((s) => {
          const recall = { ...s.recall };
          for (const it of items) {
            if (!it.sentence.trim()) continue;
            const key = it.word.toLowerCase();
            recall[key] = scheduleRecall(recall[key], ratings[key] ?? 7, date, it.verdict);
          }
          return { recall, days: update(s.days, date, (d) => markDone({ ...d, recall: items }, "recall")) };
        }),
      setDare: (date, dare) => set((s) => ({ days: update(s.days, date, (d) => markDone({ ...d, dare }, "dare")) })),
      tell: (date, didIt, story) =>
        set((s) => ({
          days: update(s.days, date, (d) => ({
            ...d,
            didIt,
            ...(story && story.trim() ? { story: story.trim().slice(0, 280) } : {}),
          })),
        })),
      finish: (date, excitement) =>
        set((s) => ({
          days: update(s.days, date, (d) =>
            markDone({ ...d, excitement, finishedAt: d.finishedAt ?? new Date().toISOString() }, "close")
          ),
        })),
      intend: (cycle, text) =>
        set((s) => {
          const t = text.trim().slice(0, 200);
          const rest = s.intentions.filter((i) => i.cycle !== cycle);
          return { intentions: t ? [{ cycle, text: t }, ...rest].slice(0, 24) : rest };
        }),
      nameWeek: (week, name) =>
        set((s) => ({ names: { ...s.names, [week]: name.trim().slice(0, 40) } })),
    }),
    {
      name: "lexy-today",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      merge: (saved, current) => {
        const s = (saved && typeof saved === "object" ? saved : {}) as Partial<TodayStore>;
        return {
          ...current,
          days: (Array.isArray(s.days) ? s.days : []).map(normalizeDay).filter((d): d is TodayDay => d !== null),
          recall: s.recall && typeof s.recall === "object" ? s.recall : {},
          intentions: Array.isArray(s.intentions) ? s.intentions : [],
          names: s.names && typeof s.names === "object" ? s.names : {},
        };
      },
      partialize: (s) => ({ days: s.days, recall: s.recall, intentions: s.intentions, names: s.names }),
    }
  )
);
