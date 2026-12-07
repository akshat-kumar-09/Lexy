import { NOT_FOR_ME_BELOW } from "@/lib/lexyCopy";
import { dateAtNoon, isPlanetId, planetById, rulerOf, type PlanetId } from "@/lib/planets";
import { cleanText } from "@/lib/quoting";
import type { LexiconWord } from "@/lib/types";

/**
 * Today: one session a day, the same shape every day. Get dressed, bring back words you kept,
 * visit the day's planet, take its dare out into the world, and close the day with a star.
 * Tomorrow opens with what happened, and that story is what the star holds.
 *
 * Shared by the server and the browser, so nothing here touches either.
 */

export type TodayStep = "dress" | "recall" | "planet" | "dare" | "close";
export const TODAY_STEPS: readonly TodayStep[] = ["dress", "recall", "planet", "dare", "close"];

export type RecallVerdict = "fits" | "close" | "off";

export interface RecallItem {
  word: string;
  /** Their own sentence with the word in it. */
  sentence: string;
  verdict?: RecallVerdict;
  /** Lexy's note on how the word sits in their sentence. */
  note?: string;
}

export interface Dare {
  planet: PlanetId;
  /** 0, 1 or 2: the dares get bigger the more often you've taken this planet's. */
  level: number;
  text: string;
  /** A word they love to take along. */
  word?: string;
  accepted: boolean;
}

export interface TodayDay {
  /** Local date, YYYY-MM-DD. */
  date: string;
  planet: PlanetId;
  done: TodayStep[];
  recall: RecallItem[];
  dare?: Dare;
  /** Did they do the dare? Unset until they say. */
  didIt?: boolean;
  /** What happened, in their own words. The day's star holds it. */
  story?: string;
  /** How much they want tomorrow's Lexy, 1–10. */
  excitement?: number;
  /** When they closed the day, and the star landed. */
  finishedAt?: string;
}

/** When a word they kept comes back next. */
export interface RecallMemo {
  due: string;
  /** Days between the last time and the next. */
  interval: number;
  /** How many times it has come back and fit. */
  seen: number;
}

// ── Dates ─────────────────────────────────────────────────────

const DAY_MS = 86_400_000;

export function addDays(date: string, n: number): string {
  const d = dateAtNoon(date);
  d.setDate(d.getDate() + n);
  return isoOf(d);
}

function isoOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Whole days from `a` to `b`: positive when `b` is later. */
export function daysBetween(a: string, b: string): number {
  return Math.round((dateAtNoon(b).getTime() - dateAtNoon(a).getTime()) / DAY_MS);
}

/** The Monday that starts a date's week: weeks run Monday to Sunday, the Sun's day. */
export function weekOf(date: string): string {
  const wd = dateAtNoon(date).getDay();
  return addDays(date, -((wd + 6) % 7));
}

// ── A new day ─────────────────────────────────────────────────

export function newDay(date: string, recall: string[]): TodayDay {
  return { date, planet: rulerOf(date).id, done: [], recall: recall.map((word) => ({ word, sentence: "" })) };
}

export function isDone(day: TodayDay | undefined, step: TodayStep): boolean {
  return Boolean(day?.done.includes(step));
}

export function markDone(day: TodayDay, step: TodayStep): TodayDay {
  return day.done.includes(step) ? day : { ...day, done: TODAY_STEPS.filter((s) => s === step || day.done.includes(s)) };
}

/** How far round the day's ring they are, from 0 to 1. */
export function ringOf(day: TodayDay | undefined): number {
  return day ? day.done.length / TODAY_STEPS.length : 0;
}

/** The first step not yet done. */
export function nextStep(day: TodayDay | undefined): TodayStep | null {
  return TODAY_STEPS.find((s) => !isDone(day, s)) ?? null;
}

// ── Bringing words back ───────────────────────────────────────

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
 * The words that come back today: the ones that are due, those they rated highest first, and
 * the longer overdue the sooner. Words kept today stay out (they're fresh), and so do words rated
 * "not for me". When fewer are due, the next ones due fill in.
 */
export function pickRecall(
  words: LexiconWord[],
  memos: Record<string, RecallMemo>,
  today: string,
  n = 3
): string[] {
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

// ── Dares ─────────────────────────────────────────────────────

/** The dares grow: the first time a planet dares you, the next two times, then from the fourth on. */
export function dareLevel(days: TodayDay[], planet: PlanetId, before: string): number {
  const taken = days.filter((d) => d.date < before && d.dare?.planet === planet && d.dare.accepted).length;
  return taken === 0 ? 0 : taken < 3 ? 1 : 2;
}

/**
 * A word they love to take along with the dare: the best-loved of today's words, or else one of
 * their favourites that hasn't gone out with a dare in the last two weeks.
 */
export function dareWord(words: LexiconWord[], recalled: string[], days: TodayDay[], today: string): LexiconWord | null {
  const byKey = new Map(words.map((w) => [w.word.toLowerCase(), w]));
  const lately = new Set(
    days
      .filter((d) => d.date < today && daysBetween(d.date, today) <= 14 && d.dare?.word)
      .map((d) => d.dare!.word!.toLowerCase())
  );
  const fresh = (w: LexiconWord | undefined): w is LexiconWord =>
    Boolean(w && w.rating >= NOT_FOR_ME_BELOW && !lately.has(w.word.toLowerCase()));
  const pick = (list: LexiconWord[]) => list.sort((a, b) => b.rating - a.rating || a.word.localeCompare(b.word))[0] ?? null;
  return pick(recalled.map((w) => byKey.get(w.toLowerCase())).filter(fresh)) ?? pick(words.filter(fresh));
}

export function makeDare(planet: PlanetId, level: number, word?: string): Dare {
  const p = planetById(planet);
  const l = Math.min(2, Math.max(0, level));
  return { planet, level: l, text: p.dares[l], ...(word ? { word } : {}), accepted: false };
}

/** The most recent day before today whose dare they took and haven't yet told Lexy about. */
export function dareToTell(days: TodayDay[], today: string): TodayDay | null {
  return (
    days
      .filter((d) => d.date < today && daysBetween(d.date, today) <= 3 && d.dare?.accepted && d.didIt === undefined)
      .sort((a, b) => b.date.localeCompare(a.date))[0] ?? null
  );
}

// ── Progress ──────────────────────────────────────────────────

/** Days that ended with a star. */
export function starDays(days: TodayDay[]): TodayDay[] {
  return days.filter((d) => d.finishedAt).sort((a, b) => a.date.localeCompare(b.date));
}

export interface Streak {
  /** Stars in the current run. */
  nights: number;
  /** Missed nights forgiven along the way. */
  cloudy: number;
}

/**
 * The run of nights with a star, counted back from today. One missed night a week is a cloudy
 * night and is forgiven; a second within seven days ends the run. Today isn't missed until it's over.
 */
export function streakOf(days: TodayDay[], today: string): Streak {
  const stars = new Set(starDays(days).map((d) => d.date));
  if (!stars.size) return { nights: 0, cloudy: 0 };
  const first = [...stars].sort()[0];
  let nights = 0;
  let cloudy = 0;
  // A missed night is only forgiven once a star before it keeps the run going.
  let pending = 0;
  let lastMiss: string | null = null;
  for (let d = today; d >= first; d = addDays(d, -1)) {
    if (stars.has(d)) {
      nights++;
      cloudy += pending;
      pending = 0;
      continue;
    }
    if (d === today) continue;
    if (lastMiss && daysBetween(d, lastMiss) < 7) break;
    lastMiss = d;
    pending++;
  }
  return { nights, cloudy };
}

export const MILESTONES = [3, 7, 14, 30, 60, 100] as const;

/** The milestone a day reaches, if its star is one of these. */
export function milestoneAt(starCount: number): number | null {
  return (MILESTONES as readonly number[]).includes(starCount) ? starCount : null;
}

/** The week's favourite word: the best-loved of the words they kept or brought back that week. */
export function favouriteOfWeek(week: string, days: TodayDay[], words: LexiconWord[]): string | null {
  const end = addDays(week, 6);
  const inWeek = (date: string) => date >= week && date <= end;
  const recalled = new Set(
    days.filter((d) => inWeek(d.date)).flatMap((d) => d.recall.filter((r) => r.sentence.trim()).map((r) => r.word.toLowerCase()))
  );
  const candidates = words.filter(
    (w) => w.rating >= NOT_FOR_ME_BELOW && (recalled.has(w.word.toLowerCase()) || inWeek((w.added ?? "").slice(0, 10)))
  );
  return candidates.sort((a, b) => b.rating - a.rating || a.word.localeCompare(b.word))[0]?.word ?? null;
}

/** Up to `n` of the week's best-loved words, for naming its constellation. */
export function namesForWeek(week: string, days: TodayDay[], words: LexiconWord[], n = 5): string[] {
  const out: string[] = [];
  let pool = words;
  for (let i = 0; i < n; i++) {
    const w = favouriteOfWeek(week, days, pool);
    if (!w) break;
    out.push(w);
    pool = pool.filter((x) => x.word.toLowerCase() !== w.toLowerCase());
  }
  return out;
}

/** Each week's stars, grouped into its constellation, oldest week first. */
export function constellations(days: TodayDay[]): { week: string; stars: TodayDay[] }[] {
  const byWeek = new Map<string, TodayDay[]>();
  for (const d of starDays(days)) {
    const w = weekOf(d.date);
    byWeek.set(w, [...(byWeek.get(w) ?? []), d]);
  }
  return [...byWeek.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([week, stars]) => ({ week, stars }));
}

// ── Keeping what's saved sound ────────────────────────────────

const STEPS = new Set<string>(TODAY_STEPS);

/** A saved day, checked field by field; null when it can't be read. */
export function normalizeDay(raw: unknown): TodayDay | null {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : null;
  if (!o || typeof o.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(o.date)) return null;
  const planet = isPlanetId(o.planet) ? o.planet : rulerOf(o.date).id;
  const done = Array.isArray(o.done) ? TODAY_STEPS.filter((s) => (o.done as unknown[]).includes(s) && STEPS.has(s)) : [];
  const recall = (Array.isArray(o.recall) ? o.recall : [])
    .map((r) => {
      const x = r && typeof r === "object" ? (r as Record<string, unknown>) : {};
      if (typeof x.word !== "string" || !x.word.trim()) return null;
      const item: RecallItem = { word: x.word.trim(), sentence: typeof x.sentence === "string" ? x.sentence : "" };
      if (x.verdict === "fits" || x.verdict === "close" || x.verdict === "off") item.verdict = x.verdict;
      if (typeof x.note === "string") item.note = x.note;
      return item;
    })
    .filter((r): r is RecallItem => r !== null)
    .slice(0, 5);
  const day: TodayDay = { date: o.date, planet, done, recall };
  const dare = o.dare && typeof o.dare === "object" ? (o.dare as Record<string, unknown>) : null;
  if (dare && isPlanetId(dare.planet) && typeof dare.text === "string") {
    day.dare = {
      planet: dare.planet,
      level: typeof dare.level === "number" ? Math.min(2, Math.max(0, Math.round(dare.level))) : 0,
      text: dare.text,
      ...(typeof dare.word === "string" && dare.word ? { word: dare.word } : {}),
      accepted: dare.accepted === true,
    };
  }
  if (typeof o.didIt === "boolean") day.didIt = o.didIt;
  if (typeof o.story === "string" && o.story.trim()) day.story = o.story.trim().slice(0, 280);
  if (typeof o.excitement === "number" && Number.isFinite(o.excitement)) day.excitement = Math.min(10, Math.max(1, o.excitement));
  if (typeof o.finishedAt === "string") day.finishedAt = o.finishedAt;
  return day;
}
