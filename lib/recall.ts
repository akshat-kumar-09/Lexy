import { NOT_FOR_ME_BELOW } from "@/lib/lexyCopy";
import { cleanText } from "@/lib/quoting";
import type { LexiconWord } from "@/lib/types";

/**
 * Recall: the words you kept come back, a few at a time, to be used in a sentence of your own.
 * Words that fit come back less often; words you love come back sooner.
 *
 * Shared by the server and the browser, so nothing here touches either.
 */

export type RecallVerdict = "fits" | "close" | "off";

export interface RecallItem {
  word: string;
  /** Their own sentence with the word in it. */
  sentence: string;
  verdict?: RecallVerdict;
  /** Lexy's note on how the word sits in their sentence. */
  note?: string;
}

/** When a kept word comes back next. */
export interface RecallMemo {
  due: string;
  /** Days between the last time and the next. */
  interval: number;
  /** How many times it has come back and fit. */
  seen: number;
}

// ── Dates (local, YYYY-MM-DD) ─────────────────────────────────

const DAY_MS = 86_400_000;

function atNoon(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12);
}

function isoOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function addDays(date: string, n: number): string {
  const d = atNoon(date);
  d.setDate(d.getDate() + n);
  return isoOf(d);
}

/** Whole days from `a` to `b`: positive when `b` is later. */
export function daysBetween(a: string, b: string): number {
  return Math.round((atNoon(b).getTime() - atNoon(a).getTime()) / DAY_MS);
}

// ── Scheduling ────────────────────────────────────────────────

/** Days until a word that fit comes back, the more times it has fit. */
const LADDER = [1, 3, 7, 14, 30, 60];

/** Words you love come back sooner and more often; ones you like less, later. */
export function ratingPace(rating: number): number {
  if (rating >= 9) return 0.6;
  if (rating >= 8) return 0.8;
  if (rating >= 7) return 1;
  return 1.4;
}

/** When a word comes back next, after it came back today and they used it. */
export function scheduleRecall(memo: RecallMemo | undefined, rating: number, today: string, verdict?: RecallVerdict): RecallMemo {
  if (verdict === "off") return { due: addDays(today, 1), interval: 1, seen: 0 };
  const seen = (memo?.seen ?? 0) + (verdict === "close" ? 0 : 1);
  const base = LADDER[Math.min(Math.max(0, seen - 1), LADDER.length - 1)];
  const interval = Math.max(1, Math.round(base * ratingPace(rating)));
  return { due: addDays(today, interval), interval, seen };
}

/** A small stable hash, so the same day picks the same words. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * The words that come back today: the ones that are due, those rated highest first, and the
 * longer overdue the sooner. Words kept today stay out (they're fresh), and so do words rated
 * "not for me". When fewer are due, the next ones due fill in.
 */
export function pickRecall(words: LexiconWord[], memos: Record<string, RecallMemo>, today: string, n = 3): string[] {
  const kept = words.filter((w) => w.rating >= NOT_FOR_ME_BELOW && (w.added ?? "").slice(0, 10) < today);
  const scored = kept.map((w) => {
    const key = w.word.toLowerCase();
    const memo = memos[key];
    const overdue = memo ? daysBetween(memo.due, today) : 1;
    const tie = (hash(`${key}|${today}`) % 1000) / 10_000;
    return { word: w.word, due: overdue >= 0, score: w.rating + Math.min(7, Math.max(0, overdue)) * 0.3 + tie, overdue };
  });
  const due = scored.filter((s) => s.due).sort((a, b) => b.score - a.score);
  const later = scored.filter((s) => !s.due).sort((a, b) => b.overdue - a.overdue || b.score - a.score);
  return [...due, ...later].slice(0, n).map((s) => s.word);
}

/** Lexy's read of each sentence, matched back to their words; anything unexpected is dropped. */
export function normalizeRecallCheck(raw: unknown, items: RecallItem[]): RecallItem[] {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const notes = Array.isArray(o.items) ? o.items : [];
  return items.map((item) => {
    const found = notes.find((n) => {
      const w = n && typeof n === "object" ? (n as Record<string, unknown>).word : undefined;
      return typeof w === "string" && w.trim().toLowerCase() === item.word.toLowerCase();
    }) as Record<string, unknown> | undefined;
    if (!found) return item;
    const verdict: RecallVerdict =
      found.verdict === "fits" || found.verdict === "close" || found.verdict === "off" ? found.verdict : "close";
    const note = cleanText(found.note, 240);
    return { ...item, verdict, ...(note ? { note } : {}) };
  });
}
