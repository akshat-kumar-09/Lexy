import { isWorldId } from "@/lib/presuasion/ideas";
import { AREA_IDS, isAreaId } from "@/lib/speech/areas";
import { TOP_BOX, normalizeGenerated } from "@/lib/speech/engine";
import type {
  AreaId,
  Carry,
  DayTally,
  ItemStat,
  Result,
  RoundSession,
  SpeechItem,
  SpeechProgress,
} from "@/lib/speech/types";

/**
 * Play progress on more than one device. The account keeps one copy; each device keeps its own.
 * They're combined with mergeProgress, which only ever moves forward (more games seen, later
 * days, more answers), so syncing twice, or in either order, gives the same result. Shared by the
 * server and the browser, so nothing here touches either.
 */

/** Days of tallies kept, and fresh games kept per area. */
export const KEEP_DAYS = 120;
export const MAX_EXTRA = 120;
/** Upper bounds on what an account copy may hold, so a bad client can't store anything huge. */
const MAX_STATS = 6000;
const MAX_ROUND = 24;
const MAX_ID = 120;

export const EMPTY_PROGRESS: SpeechProgress = { stats: {}, days: {}, daily: null, free: null, pre: null, extra: {}, carry: null, carried: 0 };

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function obj(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

function int(v: unknown, min: number, max: number): number | null {
  return typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : null;
}

function date(v: unknown): string | null {
  return typeof v === "string" && DATE.test(v) ? v : null;
}

function isResult(v: unknown): v is Result {
  return v === "right" || v === "close" || v === "wrong";
}

function stat(v: unknown): ItemStat | null {
  const o = obj(v);
  if (!o) return null;
  const box = int(o.box, 0, TOP_BOX);
  const seen = int(o.seen, 0, 100_000);
  const right = int(o.right, 0, 100_000);
  const due = date(o.due);
  const last = date(o.last);
  if (box === null || seen === null || right === null || !due || !last) return null;
  return { box, due, seen, right: Math.min(right, seen), last };
}

function tally(v: unknown): DayTally | null {
  const o = obj(v);
  if (!o) return null;
  const answered = int(o.answered, 0, 10_000);
  const right = int(o.right, 0, 10_000);
  const close = int(o.close, 0, 10_000);
  if (answered === null || right === null || close === null) return null;
  return { answered, right: Math.min(right, answered), close: Math.min(close, answered - Math.min(right, answered)) };
}

function session(v: unknown): RoundSession | null {
  const o = obj(v);
  if (!o) return null;
  const d = date(o.date);
  const ids = Array.isArray(o.ids) ? o.ids.filter((x): x is string => typeof x === "string" && x.length > 0 && x.length <= MAX_ID) : [];
  if (!d || !ids.length || ids.length > MAX_ROUND) return null;
  const rawResults = obj(o.results) ?? {};
  const results: Record<string, Result> = {};
  for (const id of ids) if (isResult(rawResults[id])) results[id] = rawResults[id] as Result;
  const s: RoundSession = {
    date: d,
    ids,
    results,
    at: int(o.at, 0, ids.length) ?? 0,
    done: o.done === true,
  };
  if (isAreaId(o.area)) s.area = o.area;
  if (isWorldId(o.world)) s.world = o.world;
  return s;
}

function carryOf(v: unknown): Carry | null {
  const o = obj(v);
  const d = o && date(o.date);
  const phrase = o && typeof o.phrase === "string" ? o.phrase.replace(/\s+/g, " ").trim().slice(0, 300) : "";
  if (!o || !d || !phrase) return null;
  return { date: d, phrase, used: o.used === true ? true : o.used === false ? false : null };
}

/** Fresh games are re-checked the way Lexy's replies are, so their ids always match their text. */
function extraFor(v: unknown, area: AreaId): SpeechItem[] {
  if (!Array.isArray(v)) return [];
  const choose: unknown[] = [];
  const elevate: unknown[] = [];
  for (const raw of v.slice(-MAX_EXTRA)) {
    const o = obj(raw);
    if (o?.kind === "choose") choose.push({ context: o.context, prompt: o.prompt, options: o.options, why: o.why });
    else if (o?.kind === "elevate") elevate.push({ context: o.context, plain: o.plain, models: o.models });
  }
  const checked = new Map(normalizeGenerated({ choose, elevate }, area).map((i) => [i.id, i]));
  // Back in the order they were written.
  const ids = v.map((raw) => obj(raw)?.id).filter((id): id is string => typeof id === "string");
  const ordered = ids.map((id) => checked.get(id)).filter((i): i is SpeechItem => Boolean(i));
  return ordered.length === checked.size ? ordered : [...checked.values()];
}

function keepRecentDays(days: Record<string, DayTally>): Record<string, DayTally> {
  const dates = Object.keys(days).sort().slice(-KEEP_DAYS);
  return Object.fromEntries(dates.map((d) => [d, days[d]]));
}

/** Read progress from anywhere (storage, the network) into a shape that's safe to use. */
export function normalizeProgress(raw: unknown): SpeechProgress {
  const o = obj(raw);
  if (!o) return { ...EMPTY_PROGRESS };

  const stats: Record<string, ItemStat> = {};
  for (const [id, v] of Object.entries(obj(o.stats) ?? {}).slice(0, MAX_STATS)) {
    const s = id.length <= MAX_ID ? stat(v) : null;
    if (s) stats[id] = s;
  }

  const days: Record<string, DayTally> = {};
  for (const [d, v] of Object.entries(obj(o.days) ?? {})) {
    const t = date(d) ? tally(v) : null;
    if (t) days[d] = t;
  }

  const extra: Partial<Record<AreaId, SpeechItem[]>> = {};
  const rawExtra = obj(o.extra) ?? {};
  for (const area of AREA_IDS) {
    const items = extraFor(rawExtra[area], area);
    if (items.length) extra[area] = items;
  }

  return {
    stats,
    days: keepRecentDays(days),
    daily: session(o.daily),
    free: session(o.free),
    pre: session(o.pre),
    extra,
    carry: carryOf(o.carry),
    carried: int(o.carried, 0, 1_000_000) ?? 0,
  };
}

/** The further-along of two records of one game: more plays, then the later play. */
function laterStat(a: ItemStat, b: ItemStat): ItemStat {
  if (a.seen !== b.seen) return a.seen > b.seen ? a : b;
  if (a.last !== b.last) return a.last > b.last ? a : b;
  return b;
}

/** The further-along of two rounds: the later day, then the one with more answers, then a finished one. */
function laterSession(a: RoundSession | null, b: RoundSession | null): RoundSession | null {
  if (!a || !b) return a ?? b;
  if (a.date !== b.date) return a.date > b.date ? a : b;
  const ra = Object.keys(a.results).length;
  const rb = Object.keys(b.results).length;
  if (ra !== rb) return ra > rb ? a : b;
  if (a.done !== b.done) return a.done ? a : b;
  return b;
}

function laterCarry(a: Carry | null, b: Carry | null): Carry | null {
  if (!a || !b) return a ?? b;
  if (a.date !== b.date) return a.date > b.date ? a : b;
  if ((a.used === null) !== (b.used === null)) return a.used === null ? b : a;
  return b;
}

/**
 * Combine two copies of Play progress. Neither copy wins outright: each game keeps whichever
 * record has gone further, each day keeps its fuller tally, and fresh games are pooled. Where
 * the two are level, `b` (usually this device) wins.
 */
export function mergeProgress(a: SpeechProgress, b: SpeechProgress): SpeechProgress {
  const stats: Record<string, ItemStat> = { ...a.stats };
  for (const [id, s] of Object.entries(b.stats)) stats[id] = stats[id] ? laterStat(stats[id], s) : s;

  const days: Record<string, DayTally> = { ...a.days };
  for (const [d, t] of Object.entries(b.days)) days[d] = days[d] && days[d].answered > t.answered ? days[d] : t;

  const extra: Partial<Record<AreaId, SpeechItem[]>> = {};
  for (const area of AREA_IDS) {
    const pooled = [...(a.extra[area] ?? [])];
    const ids = new Set(pooled.map((i) => i.id));
    for (const i of b.extra[area] ?? []) if (!ids.has(i.id)) pooled.push(i);
    if (pooled.length) extra[area] = pooled.slice(-MAX_EXTRA);
  }

  return {
    stats,
    days: keepRecentDays(days),
    daily: laterSession(a.daily, b.daily),
    free: laterSession(a.free, b.free),
    pre: laterSession(a.pre, b.pre),
    extra,
    carry: laterCarry(a.carry, b.carry),
    carried: Math.max(a.carried, b.carried),
  };
}

/** Whether two copies hold the same progress, so a sync with nothing new can be skipped. */
export function sameProgress(a: SpeechProgress, b: SpeechProgress): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * What a device does after reading the account's copy: take in the merge, and send it back only
 * when the account is missing something (a brand-new account, or progress made on this device).
 */
export function syncPlan(account: SpeechProgress | null, local: SpeechProgress): { merged: SpeechProgress; send: boolean } {
  if (!account) return { merged: local, send: true };
  const merged = mergeProgress(account, local);
  return { merged, send: !sameProgress(account, merged) };
}
