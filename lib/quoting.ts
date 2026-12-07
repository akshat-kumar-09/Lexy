/**
 * Quoting people back to themselves. When Lexy points at someone's "own words", they must really
 * be theirs, so every phrase Claude quotes is checked against what the person actually wrote.
 *
 * Shared by the server and the browser, so nothing here touches either.
 */

/** A string from Claude's reply on one line, trimmed to `max` characters; "" for anything else. */
export const cleanText = (v: unknown, max = 600): string =>
  typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";

const squash = (s: string) =>
  s
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .trim();

/** Phrases that really are in what they wrote (allowing for spacing, case and curly quotes). */
export function exactPhrases(v: unknown, source: string, max: number): string[] {
  const hay = squash(source);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of Array.isArray(v) ? v : []) {
    const p = cleanText(item, 240).replace(/^["“'‘]+|["”'’]+$/g, "");
    const k = squash(p);
    if (!p || seen.has(k) || !hay.includes(k)) continue;
    seen.add(k);
    out.push(p);
    if (out.length >= max) break;
  }
  return out;
}

/** True when `phrase` really is in `source`. */
export function quotes(source: string, phrase: string): boolean {
  const k = squash(phrase);
  return Boolean(k) && squash(source).includes(k);
}
