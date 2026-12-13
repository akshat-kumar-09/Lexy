/** A small stable string hash (FNV-1a), for ids and for shuffles that stay put all day. */
export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** The same order every time for the same seed. */
export function seededShuffle<T>(items: readonly T[], seed: string): T[] {
  const out = [...items];
  let s = hash(seed) || 1;
  for (let i = out.length - 1; i > 0; i--) {
    // xorshift32
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    const j = (s >>> 0) % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** An id that stays the same while the item's text does, wherever it sits in the bank. */
export function itemId(area: string, kind: string, text: string): string {
  return `${area}:${kind}:${hash(text.trim().toLowerCase()).toString(36)}`;
}
