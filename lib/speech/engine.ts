import { NOT_FOR_ME_BELOW } from "@/lib/lexyCopy";
import { addDays, daysBetween } from "@/lib/recall";
import { AREAS, isAreaId } from "@/lib/speech/areas";
import { itemId, seededShuffle } from "@/lib/speech/hash";
import type {
  AreaId,
  ChooseItem,
  ElevateItem,
  ItemStat,
  Judgement,
  MendItem,
  Result,
  SpeechItem,
  Verdict,
} from "@/lib/speech/types";
import type { LexiconWord } from "@/lib/types";

/**
 * How Play moves you forward on its own: each item comes back on a schedule (sooner when you
 * missed it, later as it sticks), each area has a mastery you can see, and a daily round is
 * built for you from what's due, the area you're working on, and the words you've kept.
 *
 * Shared by the server and the browser, so nothing here touches either.
 */

// ── Spaced review ─────────────────────────────────────────────

/** Days until an item comes back, by box. Box 0 is unused; 1 is "tomorrow". */
export const INTERVALS = [0, 1, 3, 7, 16, 35] as const;
export const TOP_BOX = INTERVALS.length - 1;

/** An item counts as learned once it's in box 2 or above: right, and still right when it came back. */
export const LEARNED_BOX = 2;

export function nextStat(prev: ItemStat | undefined, result: Result, today: string): ItemStat {
  const box =
    result === "right" ? (prev ? Math.min(TOP_BOX, prev.box + 1) : LEARNED_BOX) : result === "close" ? Math.max(1, prev?.box ?? 1) : 1;
  const wait = result === "right" ? INTERVALS[box] : 1;
  return {
    box,
    due: addDays(today, wait),
    seen: (prev?.seen ?? 0) + 1,
    right: (prev?.right ?? 0) + (result === "right" ? 1 : 0),
    last: today,
  };
}

export function isDue(stat: ItemStat | undefined, today: string): boolean {
  return Boolean(stat && stat.due <= today);
}

// ── Mastery ───────────────────────────────────────────────────

export type AreaStatus = "new" | "learning" | "steady" | "fluent";

export interface AreaProgress {
  area: AreaId;
  total: number;
  seen: number;
  learned: number;
  due: number;
  status: AreaStatus;
}

/** Measured against the hand-written bank, so fresh rounds from Lexy add practice, not distance. */
export function areaProgress(area: AreaId, bank: readonly SpeechItem[], stats: Record<string, ItemStat>, today: string): AreaProgress {
  const items = bank.filter((i) => i.area === area);
  let seen = 0;
  let learned = 0;
  let due = 0;
  for (const i of items) {
    const s = stats[i.id];
    if (!s) continue;
    seen += 1;
    if (s.box >= LEARNED_BOX) learned += 1;
    if (isDue(s, today)) due += 1;
  }
  const share = items.length ? learned / items.length : 0;
  const status: AreaStatus = seen === 0 ? "new" : share >= 0.8 ? "fluent" : share >= 0.4 ? "steady" : "learning";
  return { area, total: items.length, seen, learned, due, status };
}

export const STATUS_LABEL: Record<AreaStatus, string> = {
  new: "Not started",
  learning: "Learning",
  steady: "Steady",
  fluent: "Fluent",
};

/** An area stays the focus until this share of it is learned; then the next one opens. */
export const FOCUS_UNTIL = 0.6;
/** Fewer games than this seen is a taste (the one from elsewhere in a round), not a start. */
const STARTED_AT = 3;

/**
 * The area today's round leans on. It stays with the area you've put the most into until that
 * one is past FOCUS_UNTIL, so a single game from elsewhere never pulls the focus away; then it
 * opens the next, preferring one you've had a taste of, else the next in the list.
 */
export function focusArea(bank: readonly SpeechItem[], stats: Record<string, ItemStat>, today: string): AreaId {
  const all = AREAS.map((a, order) => {
    const p = areaProgress(a.id, bank, stats, today);
    return { id: a.id, p, order, share: p.total ? p.learned / p.total : 1, unseen: p.total - p.seen };
  });
  const open = all.filter((a) => a.p.status !== "fluent" && a.unseen > 0);
  const going = open
    .filter((a) => a.p.seen >= STARTED_AT && a.share < FOCUS_UNTIL)
    .sort((x, y) => y.p.seen - x.p.seen || x.order - y.order);
  if (going.length) return going[0].id;
  const next = open.filter((a) => a.p.seen < STARTED_AT).sort((x, y) => y.p.seen - x.p.seen || x.order - y.order);
  if (next.length) return next[0].id;
  const rest = (open.length ? open : all).sort((x, y) => x.share - y.share || y.p.due - x.p.due || x.order - y.order);
  return rest[0].id;
}

// ── Rounds ────────────────────────────────────────────────────

export const ROUND_SIZE = 8;

/** A kept word comes back as a game: its meaning, and four of your words to choose from. */
export const WORD_REF = "word:";

export function keptWords(words: LexiconWord[]): LexiconWord[] {
  return words.filter((w) => w.rating >= NOT_FOR_ME_BELOW && (w.lexy_definition || w.definition) && !/\s/.test(w.word.trim()) && w.source !== "metaphor");
}

export interface WordChoice {
  ref: string;
  word: string;
  meaning: string;
  options: string[];
  answer: number;
}

/** The game for one kept word, or null when there aren't enough words to choose from. */
export function wordChoice(ref: string, words: LexiconWord[]): WordChoice | null {
  const key = ref.slice(WORD_REF.length);
  const kept = keptWords(words);
  const target = kept.find((w) => w.word.toLowerCase() === key);
  if (!target || kept.length < 4) return null;
  const others = seededShuffle(
    kept.filter((w) => w !== target),
    ref
  )
    .slice(0, 3)
    .map((w) => w.word);
  const options = seededShuffle([target.word, ...others], `${ref}|order`);
  return { ref, word: target.word, meaning: target.lexy_definition || target.definition, options, answer: options.indexOf(target.word) };
}

function pickWordRef(words: LexiconWord[], stats: Record<string, ItemStat>, today: string): string | null {
  const kept = keptWords(words);
  if (kept.length < 4) return null;
  const refs = kept.map((w) => `${WORD_REF}${w.word.toLowerCase()}`);
  const due = refs.filter((r) => isDue(stats[r], today));
  const unseen = refs.filter((r) => !stats[r]);
  const pool = due.length ? due : unseen.length ? unseen : refs;
  return seededShuffle(pool, `${today}|words`)[0] ?? null;
}

/** New games in a varied order: shuffled within each kind, then taken a kind at a time. */
function mixKinds(list: SpeechItem[], seed: string): SpeechItem[] {
  const groups = new Map<string, SpeechItem[]>();
  for (const i of seededShuffle(list, seed)) groups.set(i.kind, [...(groups.get(i.kind) ?? []), i]);
  const queues = [...groups.values()];
  const out: SpeechItem[] = [];
  while (out.length < list.length) {
    for (const q of queues) {
      const next = q.shift();
      if (next) out.push(next);
    }
  }
  return out;
}

function byDue(stats: Record<string, ItemStat>) {
  return (a: SpeechItem, b: SpeechItem) => {
    const sa = stats[a.id];
    const sb = stats[b.id];
    return (sa?.due ?? "").localeCompare(sb?.due ?? "") || (sa?.box ?? 0) - (sb?.box ?? 0);
  };
}

/**
 * A round of games, as item ids. With no area, it's the day's round: what's due, new games from
 * the focus area, one from elsewhere for variety, one of your kept words, and a line to say
 * better at the end. With an area, it's a round of that area alone.
 */
export function buildRound(opts: {
  items: readonly SpeechItem[];
  stats: Record<string, ItemStat>;
  today: string;
  words?: LexiconWord[];
  area?: AreaId;
  size?: number;
  /** Changes the round when the same day needs another one. */
  salt?: string;
}): string[] {
  const { items, stats, today, words = [], area, size = ROUND_SIZE, salt = "" } = opts;
  const seed = `${today}|${area ?? "daily"}|${salt}`;
  const pool = area ? items.filter((i) => i.area === area) : items;
  const due = pool.filter((i) => isDue(stats[i.id], today)).sort(byDue(stats));
  const unseen = pool.filter((i) => !stats[i.id]);
  const notElevate = (i: SpeechItem) => i.kind !== "elevate";

  const picked: SpeechItem[] = [];
  const take = (list: SpeechItem[], n: number) => {
    for (const i of list) {
      if (n <= 0) break;
      if (picked.includes(i)) continue;
      picked.push(i);
      n -= 1;
    }
  };

  const body = size - 1; // the last place is for saying something better
  let wordRef: string | null = null;

  if (area) {
    take(due.filter(notElevate), 3);
    take(mixKinds(unseen.filter(notElevate), `${seed}|new`), body - picked.length);
  } else {
    const focus = focusArea(items, stats, today);
    const fresh = mixKinds(
      unseen.filter((i) => i.area === focus && notElevate(i)),
      `${seed}|focus`
    );
    take(due.filter(notElevate), 3);
    take(fresh, 3);
    const elsewhere = seededShuffle(
      unseen.filter((i) => i.area !== focus && notElevate(i)),
      `${seed}|elsewhere`
    );
    take(elsewhere, 1);
    wordRef = pickWordRef(words, stats, today);
    const room = body - picked.length - (wordRef ? 1 : 0);
    take(fresh, room);
    take(elsewhere, body - picked.length - (wordRef ? 1 : 0));
  }

  // Still short (everything's been seen): the ones that are least settled.
  const settled = [...pool].filter(notElevate).sort((a, b) => (stats[a.id]?.box ?? 0) - (stats[b.id]?.box ?? 0) || byDue(stats)(a, b));
  take(settled, body - picked.length - (wordRef ? 1 : 0));

  // The finale: a line to say better — due first, then the focus area, then any.
  const elevates = pool.filter((i) => i.kind === "elevate");
  const focusId = area ?? focusArea(items, stats, today);
  const finale =
    elevates.filter((i) => isDue(stats[i.id], today)).sort(byDue(stats))[0] ??
    elevates.find((i) => i.area === focusId && !stats[i.id]) ??
    seededShuffle(
      elevates.filter((i) => !stats[i.id]),
      `${seed}|finale`
    )[0] ??
    [...elevates].sort(byDue(stats))[0];

  const ids = seededShuffle(
    picked.map((i) => i.id),
    seed
  );
  if (wordRef) ids.splice(Math.min(3, ids.length), 0, wordRef);
  if (finale && !ids.includes(finale.id)) ids.push(finale.id);
  return ids.slice(0, size);
}

// ── Inside a game ─────────────────────────────────────────────

/** A choose item's options in a stable shuffled order, and where the answer landed. */
export function shuffledChoice(item: ChooseItem): { options: string[]; answer: number } {
  const options = seededShuffle(item.options, item.id);
  return { options, answer: options.indexOf(item.options[0]) };
}

export interface Token {
  text: string;
  start: number;
  end: number;
}

export function tokens(sentence: string): Token[] {
  return [...sentence.matchAll(/\S+/g)].map((m) => ({ text: m[0], start: m.index ?? 0, end: (m.index ?? 0) + m[0].length }));
}

/** Whether a tapped word is part of the slip. */
export function isSlip(item: MendItem, token: Token): boolean {
  const at = item.sentence.indexOf(item.slip);
  if (at < 0) return false;
  return token.start < at + item.slip.length && token.end > at;
}

/** The sentence with the slip mended. */
export function mended(item: MendItem): string {
  let s = item.sentence.replace(item.slip, item.fix);
  s = s
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([,.?!;:])/g, "$1")
    .replace(/^[\s,]+/, "")
    .trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ── Lexy's read of a line ─────────────────────────────────────

export function verdictResult(v: Verdict): Result {
  return v === "elegant" || v === "apt" ? "right" : v === "almost" ? "close" : "wrong";
}

export const VERDICT_LABEL: Record<Verdict, string> = {
  elegant: "Elegant",
  apt: "Apt",
  almost: "Almost",
  not_yet: "Not yet",
};

function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

export function normalizeJudgement(raw: unknown, attempt: string): Judgement {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const verdict: Verdict = o.verdict === "elegant" || o.verdict === "apt" || o.verdict === "almost" || o.verdict === "not_yet" ? o.verdict : "almost";
  return { verdict, note: str(o.note, 400), polished: str(o.polished, 400) || attempt };
}

/** A fresh round Lexy wrote for an area, checked: well-formed items only, no duplicates. */
export function normalizeGenerated(raw: unknown, area: AreaId): SpeechItem[] {
  if (!isAreaId(area)) return [];
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out: SpeechItem[] = [];
  const seen = new Set<string>();

  for (const c of Array.isArray(o.choose) ? o.choose : []) {
    const r = c && typeof c === "object" ? (c as Record<string, unknown>) : {};
    const prompt = str(r.prompt, 240);
    const context = str(r.context, 240);
    const why = str(r.why, 400);
    const options = (Array.isArray(r.options) ? r.options : []).map((x) => str(x, 160)).filter(Boolean);
    const unique = new Set(options.map((x) => x.toLowerCase()));
    if (options.length < 3 || options.length > 4 || unique.size !== options.length || !why) continue;
    if (prompt && !prompt.includes("___")) continue;
    if (!prompt && !context) continue;
    const key = (prompt || context).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const item: ChooseItem = {
      kind: "choose",
      id: itemId(area, "lexy-choose", prompt || context),
      area,
      options,
      why,
      ...(prompt ? { prompt } : {}),
      ...(context ? { context } : {}),
    };
    out.push(item);
  }

  for (const e of Array.isArray(o.elevate) ? o.elevate : []) {
    const r = e && typeof e === "object" ? (e as Record<string, unknown>) : {};
    const plain = str(r.plain, 240);
    const context = str(r.context, 240);
    const models = (Array.isArray(r.models) ? r.models : []).map((x) => str(x, 240)).filter(Boolean).slice(0, 3);
    if (!plain || !context || !models.length || seen.has(plain.toLowerCase())) continue;
    seen.add(plain.toLowerCase());
    const item: ElevateItem = { kind: "elevate", id: itemId(area, "lexy-elevate", plain), area, context, plain, models };
    out.push(item);
  }
  return out;
}

// ── How it's going ────────────────────────────────────────────

export interface DayTally {
  answered: number;
  right: number;
  close: number;
}

export interface WeekSummary {
  answered: number;
  /** 0–1, with a near miss counted as half. */
  accuracy: number | null;
  previousAccuracy: number | null;
  daysPractised: number;
}

export function weekSummary(days: Record<string, DayTally>, today: string): WeekSummary {
  let answered = 0;
  let score = 0;
  let prevAnswered = 0;
  let prevScore = 0;
  let daysPractised = 0;
  for (const [date, t] of Object.entries(days)) {
    const ago = daysBetween(date, today);
    if (ago < 0 || ago > 13 || !t.answered) continue;
    const s = t.right + t.close / 2;
    if (ago <= 6) {
      answered += t.answered;
      score += s;
      daysPractised += 1;
    } else {
      prevAnswered += t.answered;
      prevScore += s;
    }
  }
  return {
    answered,
    accuracy: answered ? score / answered : null,
    previousAccuracy: prevAnswered >= 5 ? prevScore / prevAnswered : null,
    daysPractised,
  };
}

/** The phrase to take into the day: one from the round that they got right, if any. */
export function pickCarry(items: SpeechItem[], results: Record<string, Result>): string | null {
  const withCarry = items.filter((i) => (i.kind === "choose" || i.kind === "elevate") && i.carry) as (ChooseItem | ElevateItem)[];
  const best = withCarry.find((i) => results[i.id] === "right") ?? withCarry[0];
  if (best?.carry) return best.carry;
  const lift = items.find((i) => i.kind === "elevate") as ElevateItem | undefined;
  return lift?.models[0] ?? null;
}
