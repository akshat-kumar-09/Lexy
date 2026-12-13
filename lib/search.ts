import { cleanWordInput } from "@/lib/wordStory";
import type { LexiconWord } from "@/lib/types";

/**
 * Search goes both ways: a word to its meaning, or a meaning to the words for it.
 *
 * Shared by the server (lib/lexyTasks.ts) and the browser, so nothing here touches either.
 */

export type SearchMode = "word" | "meaning";

/** Longest description Lexy reads in one search. */
export const MAX_QUERY = 300;

export function cleanQuery(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.normalize("NFC").replace(/\s+/g, " ").trim().slice(0, MAX_QUERY);
}

/** Phrasings that only make sense when someone is describing a meaning. */
const DESCRIBING =
  /\b(word|words|term|name|phrase)\s+(for|that|which|when|meaning|describing|to describe)\b|\b(what'?s|what is|whats|is there)\b|\b(someone|somebody|something|person|people|feeling|when you|when someone|the act of|the state of|the quality of|a way of|means?|meaning|like|kind of|sort of)\b|\?/i;

/**
 * Which way to search, from what was typed. A single word (or a short fixed phrase such as
 * "ad hoc") is looked up; anything that reads as a description finds words for it.
 */
export function guessMode(raw: string): SearchMode {
  const q = cleanQuery(raw);
  if (!q) return "word";
  const parts = q.split(" ");
  if (parts.length === 1) return "word";
  if (DESCRIBING.test(q)) return "meaning";
  if (parts.length === 2 && lookupTarget(q)) return "word";
  return "meaning";
}

/** The word to open for a word search, or null when it can't be a headword. */
export function lookupTarget(raw: string): string | null {
  const q = cleanQuery(raw).replace(/^["“'‘]+|["”'’.!?]+$/g, "");
  return cleanWordInput(q);
}

export function wordHref(word: string): string {
  return `/word/${encodeURIComponent(word.trim().toLowerCase())}`;
}

// ── Meaning → words ───────────────────────────────────────────

export interface ReverseHit {
  word: string;
  pronunciation: string;
  part_of_speech: string;
  /** The sense that fits, in one plain line. */
  definition: string;
  /** What this word says about the meaning that the others don't. */
  fit: string;
}

export interface ReverseResult {
  query: string;
  hits: ReverseHit[];
  /** Anything worth saying first: no exact word exists, or a clue was read one way. */
  note?: string;
}

export const REVERSE_MAX_HITS = 8;

function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

/** What Claude sent back, checked: real fields only, no repeats, best fit first. */
export function normalizeReverse(raw: unknown, query: string): ReverseResult {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const list = Array.isArray(o.words) ? o.words : [];
  const seen = new Set<string>();
  const hits: ReverseHit[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const word = cleanWordInput(str(r.word, 64));
    const definition = str(r.definition, 240);
    if (!word || !definition) continue;
    const key = word.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    hits.push({
      word,
      pronunciation: str(r.pronunciation, 80),
      part_of_speech: str(r.part_of_speech, 40),
      definition,
      fit: str(r.fit, 240),
    });
    if (hits.length >= REVERSE_MAX_HITS) break;
  }
  const note = str(o.note, 300);
  return { query, hits, ...(note ? { note } : {}) };
}

// ── Your own words, matched instantly ─────────────────────────

const STOP = new Set(
  "a an the of to for and or but in on at by with from as is are be been being it its this that these those who whom which what whats what's when where why how word words term name phrase someone somebody something person people their them they his her he she you your my me i we our us one ones doesn't dont don't not no do does did keep keeps kept very really just about into out up like kind sort way there is".split(
    " "
  )
);

function tokens(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[^\p{L}\s'-]/gu, " ")
    .split(/\s+/)
    .map((t) => t.replace(/^['-]+|['-]+$/g, ""))
    .filter((t) => t.length > 2 && !STOP.has(t));
}

/** A rough stem, so "locked" meets "lock" and "thoughts" meets "thought". */
function stem(t: string): string {
  return t.replace(/(ingly|edly|ing|ed|ly|es|s)$/u, "").slice(0, 7) || t;
}

/** Kept words whose name starts with what's typed — for looking a word up. */
export function prefixMatches(raw: string, words: LexiconWord[], limit = 6): LexiconWord[] {
  const q = cleanQuery(raw).toLowerCase();
  if (!q) return [];
  return words
    .filter((w) => w.word.toLowerCase().startsWith(q) && w.word.toLowerCase() !== q)
    .sort((a, b) => a.word.length - b.word.length || b.rating - a.rating)
    .slice(0, limit);
}

/** Kept words whose meaning shares the description's ideas — shown before Lexy answers. */
export function meaningMatches(raw: string, words: LexiconWord[], limit = 4): LexiconWord[] {
  const want = new Set(tokens(cleanQuery(raw)).map(stem));
  if (want.size === 0) return [];
  const scored = words
    .map((w) => {
      const text = [w.definition, w.lexy_definition, w.reference_definition].filter(Boolean).join(" ");
      const have = new Set(tokens(text).map(stem));
      let score = 0;
      for (const t of want) if (have.has(t)) score += 1;
      return { w, score: score / Math.sqrt(want.size) };
    })
    .filter((s) => s.score >= (want.size <= 2 ? 0.7 : 0.9))
    .sort((a, b) => b.score - a.score || b.w.rating - a.w.rating);
  return scored.slice(0, limit).map((s) => s.w);
}
