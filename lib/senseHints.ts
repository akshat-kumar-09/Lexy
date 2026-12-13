import type { WordSource } from "@/lib/types";

/**
 * The sense a word was found in (a meaning search, a Discover card, a sharpened line) and where it
 * was found, carried to its page for this visit. The word's story then covers that sense the first
 * time it's written, and a word kept there remembers where it came from.
 */
const hints = new Map<string, { definition: string; source?: WordSource }>();

export function rememberSense(word: string, definition: string, source?: WordSource): void {
  const d = definition.trim();
  if (d) hints.set(word.trim().toLowerCase(), { definition: d.slice(0, 240), source });
}

export function senseFor(word: string): string | null {
  return hints.get(word.trim().toLowerCase())?.definition ?? null;
}

export function sourceFor(word: string): WordSource | null {
  return hints.get(word.trim().toLowerCase())?.source ?? null;
}
