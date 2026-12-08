import { FAVOURITE_THRESHOLD, NOT_FOR_ME_BELOW } from "@/lib/lexyCopy";
import { shuffled } from "@/lib/shuffle";
import type { RecallVerdict } from "@/lib/today";
import type { LexiconWord } from "@/lib/types";

/**
 * Jupiter's game. Every ten words rated in Deep Dive opens a game played with the ones they loved
 * most, while the rest of the ten try to trick them. Three levels, each harder: spot the word that
 * fits, spell it from its letters, then wear it in a sentence of their own that Lexy reads,
 * holding the words they love most to the fullest sense.
 *
 * Shared by the server and the browser, so nothing here touches either.
 */

/** Ratings it takes to open a game. */
export const GAME_EVERY = 10;
/** The most words in play at once. */
export const GAME_MAX_WORDS = 5;
/** The fewest, when they kept that many. */
export const GAME_MIN_WORDS = 3;
/** Sentences to write in level 3: the words they love most. */
export const WRITE_MAX = 3;
export const BLANK = "___";

export type GameLevel = 1 | 2 | 3;

export const LEVELS: readonly { level: GameLevel; name: string; how: string }[] = [
  { level: 1, name: "Spot it", how: "Pick the word that fits. The rest of your ten will try to trick you." },
  { level: 2, name: "Spell it", how: "No choices now. Build the word from its letters." },
  { level: 3, name: "Wear it", how: "Use it in a sentence of your own. Lexy reads it, and knows how much you love it." },
];

export interface GameSentences {
  sentence?: string;
  sentence2?: string;
}

const key = (w: string) => w.trim().toLowerCase();
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The words in play: kept ones only, best-loved first. Every favourite plays, up to five; if they
 * loved fewer than three, the next best kept words make up three.
 */
export function gameWords(rated: readonly LexiconWord[]): LexiconWord[] {
  const kept = rated
    .filter((w) => w.rating >= NOT_FOR_ME_BELOW)
    .sort((a, b) => b.rating - a.rating || a.word.localeCompare(b.word));
  const loved = kept.filter((w) => w.rating >= FAVOURITE_THRESHOLD).length;
  return kept.slice(0, Math.min(GAME_MAX_WORDS, Math.max(GAME_MIN_WORDS, loved)));
}

/** The ten a game is played from: the first ten rated since the last game that are still kept. */
export function readyTen(rated: readonly string[], words: Record<string, LexiconWord>): LexiconWord[] {
  const out: LexiconWord[] = [];
  for (const k of rated) {
    const w = words[key(k)];
    if (w && !out.includes(w)) out.push(w);
    if (out.length === GAME_EVERY) break;
  }
  return out;
}

/** The sentence with the word blanked out, or null when the word isn't there exactly once as it is. */
export function blankOut(sentence: string, word: string): string | null {
  const re = new RegExp(`(^|[^\\p{L}])${escape(word)}(?![\\p{L}])`, "giu");
  const hits = sentence.match(re);
  if (!hits || hits.length !== 1) return null;
  return sentence.replace(re, (_m, pre: string) => `${pre}${BLANK}`);
}

function cleanBlank(v: unknown, word: string): string | undefined {
  if (typeof v !== "string") return undefined;
  let s = v.replace(/\s+/g, " ").trim();
  if (!s || s.length > 280) return undefined;
  s = s.replace(/_{2,}/g, BLANK);
  if (!s.includes(BLANK)) {
    const b = blankOut(s, word);
    if (!b) return undefined;
    s = b;
  }
  if (s.split(BLANK).length !== 2) return undefined;
  // The answer, or a form of it, showing somewhere else gives the game away.
  if (new RegExp(`(^|[^\\p{L}])${escape(word)}`, "iu").test(s)) return undefined;
  return s;
}

/** Lexy's sentences, kept only where each has one blank and doesn't give the word away. */
export function normalizeGameSentences(raw: unknown, words: readonly string[]): Record<string, GameSentences> {
  const out: Record<string, GameSentences> = {};
  const items =
    raw && typeof raw === "object" && Array.isArray((raw as { items?: unknown }).items)
      ? ((raw as { items: unknown[] }).items as unknown[])
      : [];
  for (const it of items) {
    if (!it || typeof it !== "object") continue;
    const o = it as Record<string, unknown>;
    const target = words.find((w) => typeof o.word === "string" && key(w) === key(o.word));
    if (!target || out[key(target)]) continue;
    const s1 = cleanBlank(o.sentence, target);
    const s2 = cleanBlank(o.sentence2, target);
    if (!s1 && !s2) continue;
    out[key(target)] = { ...(s1 ? { sentence: s1 } : {}), ...(s2 && s2 !== s1 ? { sentence2: s2 } : {}) };
  }
  return out;
}

/** The meaning to show as a clue. */
export function clueOf(w: LexiconWord): string {
  return (w.lexy_definition || w.definition || "").trim();
}

/**
 * The sentence for a level: Lexy's, else their saved example with the word blanked, else none
 * (the round then asks by meaning alone). Level 2 prefers a second, different sentence.
 */
export function sentenceFor(w: LexiconWord, level: 1 | 2, sentences: Record<string, GameSentences>): string | null {
  const s = sentences[key(w.word)];
  const fromExample = w.example ? blankOut(w.example, w.word) : null;
  if (level === 1) return s?.sentence ?? s?.sentence2 ?? fromExample;
  return s?.sentence2 ?? s?.sentence ?? fromExample;
}

/**
 * Four choices: the word, and three others from their ten, the same part of speech first so
 * grammar can't give it away.
 */
export function optionsFor(w: LexiconWord, pool: readonly LexiconWord[], seed: number, n = 4): string[] {
  const others = pool.filter((p) => key(p.word) !== key(w.word));
  const pos = (p: LexiconWord) => (p.part_of_speech || "").trim().toLowerCase();
  const same = others.filter((p) => pos(p) && pos(p) === pos(w));
  const rest = others.filter((p) => !same.includes(p));
  const picks = [...shuffled(same, seed), ...shuffled(rest, seed + 1)].slice(0, n - 1).map((p) => p.word);
  return shuffled([w.word, ...picks], seed + 2);
}

/** Only plain words are spelled from tiles; anything with a space or hyphen sits out level 2. */
export function spellable(word: string): boolean {
  return /^\p{L}{2,20}$/u.test(word.trim());
}

export function lettersFor(word: string, seed: number): string[] {
  return shuffled([...word.trim().toLowerCase()], seed);
}

/** Three stars for a clean level, two for one slip, one otherwise. */
export function starsFor(misses: number): 1 | 2 | 3 {
  return misses <= 0 ? 3 : misses === 1 ? 2 : 1;
}

/** Points for a right answer: more first time, and more the longer the run of first-time rights. */
export function pointsFor(firstTry: boolean, run: number): number {
  return firstTry ? 10 + Math.min(Math.max(run, 0), 5) * 2 : 4;
}

/** Level 3: what Lexy's read is worth. Unread (Lexy couldn't check) still counts for something. */
export function writePoints(verdict: RecallVerdict | undefined): number {
  if (verdict === "fits") return 30;
  if (verdict === "close") return 15;
  if (verdict === "off") return 0;
  return 10;
}

/** Stars for level 3: by how many sentences fitted. */
export function writeStars(fits: number, of: number): 1 | 2 | 3 {
  if (of <= 0) return 1;
  if (fits >= of) return 3;
  return fits >= Math.ceil(of / 2) ? 2 : 1;
}

/** When Lexy can't read it: does the sentence at least use the word (or a form of it), in a real sentence? */
export function usesWord(sentence: string, word: string): boolean {
  const tokens = sentence.toLowerCase().match(/\p{L}+/gu) ?? [];
  if (tokens.length < 4) return false;
  const w = key(word);
  const stem = w.length > 4 ? w.replace(/(e|y)$/, "") : w;
  return tokens.some((t) => t === w || t.startsWith(stem));
}

export interface GameRecord {
  at: string;
  words: string[];
  score: number;
  stars: number[];
}
