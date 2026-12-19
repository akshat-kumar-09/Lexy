"use client";

import { BANK } from "@/lib/speech/bank";
import { nextStat } from "@/lib/speech/engine";
import { KEEP_DAYS, MAX_EXTRA } from "@/lib/speech/sync";
import type { AreaId, Result, RoundSession, SpeechItem, SpeechProgress } from "@/lib/speech/types";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/**
 * Play lives on this device: where each game sits in its review (Pre-suasion's situations
 * included), how each day went, the rounds in progress, and the phrase you're carrying into today.
 */

export type { Carry, RoundSession, SpeechProgress } from "@/lib/speech/types";

export type RoundKind = "daily" | "free" | "pre";

interface SpeechState extends SpeechProgress {
  start: (kind: RoundKind, session: Omit<RoundSession, "results" | "at" | "done">) => void;
  answer: (kind: RoundKind, id: string, result: Result, today: string) => void;
  advance: (kind: RoundKind) => void;
  finish: (kind: RoundKind, carry: string | null) => void;
  answerCarry: (used: boolean) => void;
  addExtra: (area: AreaId, items: SpeechItem[]) => void;
  /** Take in progress merged with the account's (see lib/speech/sync.ts). */
  replaceProgress: (p: SpeechProgress) => void;
}


export const useSpeech = create<SpeechState>()(
  persist(
    (set) => ({
      stats: {},
      days: {},
      daily: null,
      free: null,
      pre: null,
      extra: {},
      carry: null,
      carried: 0,
      start: (kind, s) => set({ [kind]: { ...s, results: {}, at: 0, done: false } }),
      answer: (kind, id, result, today) =>
        set((st) => {
          const session = st[kind];
          if (!session || id in session.results) return st;
          const tally = st.days[today] ?? { answered: 0, right: 0, close: 0 };
          const days = {
            ...st.days,
            [today]: {
              answered: tally.answered + 1,
              right: tally.right + (result === "right" ? 1 : 0),
              close: tally.close + (result === "close" ? 1 : 0),
            },
          };
          const dates = Object.keys(days).sort();
          for (const d of dates.slice(0, Math.max(0, dates.length - KEEP_DAYS))) delete days[d];
          return {
            stats: { ...st.stats, [id]: nextStat(st.stats[id], result, today) },
            days,
            [kind]: { ...session, results: { ...session.results, [id]: result } },
          };
        }),
      advance: (kind) =>
        set((st) => {
          const session = st[kind];
          return session ? { [kind]: { ...session, at: Math.min(session.ids.length, session.at + 1) } } : st;
        }),
      finish: (kind, carry) =>
        set((st) => {
          const session = st[kind];
          if (!session || session.done) return st;
          const next: Partial<SpeechState> = { [kind]: { ...session, done: true, at: session.ids.length } };
          if (kind === "daily" && carry) next.carry = { date: session.date, phrase: carry, used: null };
          return next;
        }),
      answerCarry: (used) =>
        set((st) => (st.carry && st.carry.used === null ? { carry: { ...st.carry, used }, carried: st.carried + (used ? 1 : 0) } : st)),
      addExtra: (area, items) =>
        set((st) => {
          const have = st.extra[area] ?? [];
          const ids = new Set(have.map((i) => i.id));
          return { extra: { ...st.extra, [area]: [...have, ...items.filter((i) => !ids.has(i.id))].slice(-MAX_EXTRA) } };
        }),
      replaceProgress: (p) => set(progressOf(p)),
    }),
    {
      name: "lexy-speech",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => progressOf(s),
    }
  )
);

/** Just the progress, without the actions: what's saved and synced. */
export function progressOf(s: SpeechProgress): SpeechProgress {
  return { stats: s.stats, days: s.days, daily: s.daily, free: s.free, pre: s.pre, extra: s.extra, carry: s.carry, carried: s.carried };
}

/** Every game there is: the hand-written bank and what Lexy has written since. */
export function allItems(extra: Partial<Record<AreaId, SpeechItem[]>>): SpeechItem[] {
  return [...BANK, ...Object.values(extra).flatMap((list) => list ?? [])];
}
