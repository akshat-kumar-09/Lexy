/**
 * Your voice: five outfits of language, each worn to the same ordinary evening, so the only
 * difference between them is the cut. People come to it in different ways, and each has a door:
 *
 * - They know what they like: wear one outfit.
 * - They like several: layer up to three, like clothes (a cardigan, a coat over it, a scarf on top).
 * - They don't know: write first, and Lexy's mirror shows what they're already wearing.
 * - They change with the day: each day starts with "what are you wearing today?", and a strip
 *   of the week shows what they wore.
 * - They want inspiration from all five: the rail is always one tap away.
 *
 * Whatever they wear, they tailor it in fittings (short pieces about their own life, which Lexy
 * reads for what is already theirs) until it stops being an outfit and becomes their own voice.
 * Their traits belong to them, not to any outfit. Lexy points at their words; it never writes them.
 *
 * Shared by the server (lib/lexyTasks.ts) and the browser, so nothing here touches either.
 */

import { cleanText, exactPhrases, quotes } from "@/lib/quoting";

export const OUTFIT_IDS = ["linen", "silk", "denim", "wool", "tailored"] as const;
export type OutfitId = (typeof OUTFIT_IDS)[number];

export interface Outfit {
  id: OutfitId;
  /** One word, like a fabric on a label. */
  name: string;
  /** The garment it would be. */
  garment: string;
  /** How it feels to wear, in one line. */
  feel: string;
  /** The same evening, said in this outfit. */
  piece: string;
  /** What makes it this outfit — shown as "how it's cut", and given to Lexy for every fitting. */
  cut: string[];
  /** The fabric's colour. */
  swatch: string;
}

/** What all five pieces are about, so you compare the cut and not the story. */
export const OUTFIT_SCENE = "The same evening, five ways: walking home tired, and happy for no reason.";

export const OUTFITS: readonly Outfit[] = [
  {
    id: "linen",
    name: "Linen",
    garment: "A white linen shirt",
    feel: "Say it straight, and let that be enough.",
    piece:
      "I walked home the long way tonight. My feet hurt, my bag was heavy, and nothing at work had gone right. Then I passed an open kitchen window and smelled onions frying, and I was happy. Just like that. I didn't try to work out why. I slowed down so it would last until my street, and it did.",
    cut: ["Short, plain sentences", "Things you can see, smell and touch", "The feeling named once, simply", "Nothing extra"],
    swatch: "#E9DFC9",
  },
  {
    id: "silk",
    name: "Silk",
    garment: "A silk scarf",
    feel: "Let the pictures carry the feeling.",
    piece:
      "The streetlights came on one by one, as if the evening were counting me home. Somewhere a window stood open, and the smell of frying onions drifted into the road. I was tired all the way down to my shoes, and still a small happiness rose in me, the way bread rises: slowly, quietly, without asking whether it was allowed.",
    cut: ["Pictures do the explaining", "A rhythm you can hear aloud", "One image at a time, never a pile", "Unhurried"],
    swatch: "#C99A8E",
  },
  {
    id: "denim",
    name: "Denim",
    garment: "A worn denim jacket",
    feel: "Tell the truth, especially the funny parts.",
    piece:
      "By any sensible measure, today was a loss. I missed a deadline, spilled tea on my one clean shirt, and agreed to a meeting I've been dodging for weeks. So it was slightly embarrassing to be walking home grinning. Someone was frying onions, the air had gone soft, and my brain, which never consults me, decided we were happy. I've stopped arguing with it.",
    cut: ["Honest about your own mess", "Funny by understatement", "Looking at yourself from one step aside", "Ends lighter than it starts"],
    swatch: "#5D6875",
  },
  {
    id: "wool",
    name: "Wool",
    garment: "A wool cardigan",
    feel: "Talk to one person, close.",
    piece:
      "Have you ever walked home so tired you could barely lift your feet, and found you were happy anyway? That was me tonight. Someone nearby was cooking with the window open, and it smelled like being looked after. I thought of you, and how you'd tease me for smiling at nothing. Maybe I was. But for a minute the day felt kind, and I wanted you to know.",
    cut: ["Speaks to someone: “you”", "Tender, never sugary", "Small details you'd share with a friend", "Says what people usually keep in"],
    swatch: "#B08A63",
  },
  {
    id: "tailored",
    name: "Tailored",
    garment: "A tailored coat",
    feel: "Think it through, out loud, in order.",
    piece:
      "Three facts about tonight. I was tired. The day had gone badly. I was happy. The first two don't explain the third, so something else must. My best guess is the walk: twenty minutes with nothing to fix, the smell of someone's dinner, the streetlights coming on in order. Happiness doesn't always need a reason. Sometimes it only needs a gap wide enough to get in.",
    cut: ["The point first, then the reasons", "Exact words; numbers when they help", "Each sentence follows from the last", "Lands on one clear idea"],
    swatch: "#2A2420",
  },
];

export function isOutfitId(v: unknown): v is OutfitId {
  return typeof v === "string" && (OUTFIT_IDS as readonly string[]).includes(v);
}

export function outfitById(id: OutfitId): Outfit {
  return OUTFITS.find((o) => o.id === id)!;
}

// ── Looks: one outfit, or several layered ─────────────────────

/** A look is one to three outfits, the first underneath and the last on top. */
export type Look = OutfitId[];

/** Like clothes: past three layers, nothing shows. */
export const MAX_LAYERS = 3;

/** Valid, distinct outfits, at most three, in the order given. */
export function normalizeLook(v: unknown): Look {
  const out: Look = [];
  for (const id of Array.isArray(v) ? v : []) {
    if (isOutfitId(id) && !out.includes(id)) out.push(id);
    if (out.length >= MAX_LAYERS) break;
  }
  return out;
}

export function sameLook(a: readonly OutfitId[], b: readonly OutfitId[]): boolean {
  return a.length === b.length && a.every((id, i) => id === b[i]);
}

/** Short, for labels: "Wool · Tailored · Silk". */
export function lookName(look: readonly OutfitId[]): string {
  return look.map((id) => outfitById(id).name).join(" · ");
}

/** The way you'd describe what you're wearing. */
export function lookSentence(look: readonly OutfitId[]): string {
  const g = look.map((id) => outfitById(id).garment.toLowerCase());
  const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
  if (g.length === 0) return "";
  if (g.length === 1) return `${cap(g[0])}.`;
  if (g.length === 2) return `${cap(g[0])}, with ${g[1]} over it.`;
  return `${cap(g[0])}, ${g[1]} over it, and ${g[2]} on top.`;
}

/** What they wore on a day. */
export interface WornDay {
  /** Local date, YYYY-MM-DD. */
  date: string;
  look: Look;
}

const MAX_DAYS = 60;

/** Note what they're wearing on a date; a day keeps its latest look. Newest first. */
export function recordDay(days: WornDay[], date: string, look: Look): WornDay[] {
  if (!look.length) return days;
  const rest = days.filter((d) => d.date !== date);
  return [{ date, look: [...look] }, ...rest].sort((a, b) => b.date.localeCompare(a.date)).slice(0, MAX_DAYS);
}

/** The look they've worn most across their fittings (the latest wins a tie), or null before any. */
export function mostWornLook(fittings: Pick<VoiceFitting, "look">[]): Look | null {
  const counts = new Map<string, { look: Look; n: number; first: number }>();
  fittings.forEach((f, i) => {
    if (!f.look.length) return;
    const k = f.look.join("+");
    const c = counts.get(k);
    if (c) c.n += 1;
    else counts.set(k, { look: f.look, n: 1, first: i });
  });
  let best: { look: Look; n: number; first: number } | null = null;
  for (const c of counts.values()) {
    if (!best || c.n > best.n || (c.n === best.n && c.first < best.first)) best = c;
  }
  return best ? [...best.look] : null;
}

/** Small moments from your own life to write a fitting about. Any moment of your own works too. */
export const FITTING_MOMENTS: readonly string[] = [
  "The last time you laughed until it hurt.",
  "Something you changed your mind about.",
  "A place you keep going back to.",
  "Someone who taught you something without trying.",
  "A meal you still remember.",
  "Something you're quietly proud of.",
  "What this morning was like.",
  "Something you love that other people find boring.",
  "A time you were wrong, and glad of it.",
  "What you'd do with a free afternoon.",
  "A sound that takes you somewhere.",
  "The moment you knew something had to change.",
];

export function fittingMoment(index: number): string {
  const n = FITTING_MOMENTS.length;
  return FITTING_MOMENTS[((Math.floor(index) % n) + n) % n];
}

// ── Fittings ──────────────────────────────────────────────────

/** A habit of their own voice that Lexy noticed — not the outfit's. */
export interface VoiceTraitNote {
  name: string;
  detail: string;
}

/** A trait as it builds up over fittings: seen more often, it's more surely theirs. */
export interface VoiceTrait extends VoiceTraitNote {
  seen: number;
  lastAt: string;
}

export interface VoicePull {
  /** Their own words, exactly. */
  phrase: string;
  why: string;
}

export interface VoiceAlteration {
  name: string;
  why: string;
}

export interface VoiceFitting {
  /** What they were wearing for it. */
  look: Look;
  /** What they wrote about, or "" for a moment of their own. */
  moment: string;
  draft: string;
  /** 1–10: how much of it sounds like them rather than the outfit. */
  yours: number;
  /** Where the outfit and the person meet — their exact words. */
  fits: string[];
  /** Where they wore it like a costume. */
  pulls: VoicePull[];
  /** What Lexy saw that is theirs alone. */
  signature: VoiceTraitNote[];
  alteration: VoiceAlteration | null;
  at: string;
}

/** The voice they've found, named once they've had enough fittings. */
export interface NamedVoice {
  name: string;
  /** How they sound at their best, said to them. */
  line: string;
  traits: VoiceTraitNote[];
  /** Their best lines, exactly as they wrote them. */
  lines: string[];
  /** The one thing to keep working on. */
  next: string;
  /** The look they wore most, when it was named. */
  look: Look;
  /** How many fittings they had done when it was named. */
  fittings: number;
  at: string;
}

/** Fittings before Lexy can name the voice, and how often a trait must show up to count. */
export const FITTINGS_TO_NAME = 3;
export const TRAIT_SURE_AT = 2;
const MAX_TRAITS = 12;

export function yoursWord(n: number): string {
  if (n >= 9) return "Your own";
  if (n >= 7) return "Almost yours";
  if (n >= 4) return "Wearing it";
  return "Borrowed";
}

function traitNotes(v: unknown, max: number): VoiceTraitNote[] {
  const seen = new Set<string>();
  const out: VoiceTraitNote[] = [];
  for (const item of Array.isArray(v) ? v : []) {
    const o = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    const name = cleanText(o.name, 60);
    const key = name.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    out.push({ name, detail: cleanText(o.detail, 300) });
    if (out.length >= max) break;
  }
  return out;
}

/** Keep the well-formed parts of a fitting; every quoted phrase must really be theirs. */
export function normalizeFitting(
  raw: unknown,
  f: { look: Look; moment: string; draft: string },
  at: string
): VoiceFitting | null {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const n = typeof o.yours === "number" ? o.yours : Number.parseFloat(cleanText(o.yours));
  if (!Number.isFinite(n)) return null;
  const pulls = (Array.isArray(o.pulls) ? o.pulls : [])
    .map((p) => {
      const r = (p && typeof p === "object" ? p : {}) as Record<string, unknown>;
      return { phrase: cleanText(r.phrase, 240).replace(/^["“'‘]+|["”'’]+$/g, ""), why: cleanText(r.why, 300) };
    })
    .filter((p) => p.phrase && p.why && quotes(f.draft, p.phrase))
    .slice(0, 2);
  const alt = (o.alteration && typeof o.alteration === "object" ? o.alteration : {}) as Record<string, unknown>;
  const altName = cleanText(alt.name, 80);
  return {
    look: [...f.look],
    moment: f.moment,
    draft: f.draft,
    yours: Math.min(10, Math.max(1, Math.round(n))),
    fits: exactPhrases(o.fits, f.draft, 3),
    pulls,
    signature: traitNotes(o.signature, 3),
    alteration: altName ? { name: altName, why: cleanText(alt.why, 400) } : null,
    at,
  };
}

/** Keep the well-formed parts of a named voice; its lines must come from their own pieces. */
export function normalizeNamedVoice(
  raw: unknown,
  v: { look: Look; drafts: string[]; fittings: number },
  at: string
): NamedVoice | null {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const name = cleanText(o.name, 60);
  if (!name) return null;
  return {
    name,
    line: cleanText(o.line, 300),
    traits: traitNotes(o.traits, 5),
    lines: exactPhrases(o.lines, v.drafts.join("\n\n"), 4),
    next: cleanText(o.next, 300),
    look: [...v.look],
    fittings: v.fittings,
    at,
  };
}

/**
 * Add what one fitting noticed to the traits so far. A trait Lexy sees again (by name) grows
 * stronger and takes the newest wording; the surest traits come first.
 */
export function mergeTraits(traits: VoiceTrait[], found: VoiceTraitNote[], at: string): VoiceTrait[] {
  const out = traits.map((t) => ({ ...t }));
  for (const note of found) {
    const hit = out.find((t) => t.name.toLowerCase() === note.name.toLowerCase());
    if (hit) {
      hit.seen += 1;
      hit.lastAt = at;
      if (note.detail) hit.detail = note.detail;
    } else {
      out.push({ ...note, seen: 1, lastAt: at });
    }
  }
  return out.sort((a, b) => b.seen - a.seen || b.lastAt.localeCompare(a.lastAt)).slice(0, MAX_TRAITS);
}

/** Enough fittings, and at least one trait that keeps showing up: time to name the voice. */
export function readyToName(fittings: number, traits: VoiceTrait[]): boolean {
  return fittings >= FITTINGS_TO_NAME && traits.some((t) => t.seen >= TRAIT_SURE_AT);
}

// ── The mirror: write first, see what you're already wearing ──

export interface MirrorShare {
  outfit: OutfitId;
  /** Percent of the piece in this outfit; a read's shares add up to 100. */
  share: number;
  /** Their own words that show it. */
  evidence: string[];
}

export interface MirrorRead {
  blend: MirrorShare[];
  /** What they're already wearing, said to them. */
  read: string;
  /** The look Lexy would put them in. */
  look: Look;
  why: string;
  draft: string;
  at: string;
}

/** Keep the well-formed parts of a mirror read: real outfits, shares that add up to 100, their own words. */
export function normalizeMirror(raw: unknown, draft: string, at: string): MirrorRead | null {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const seen = new Set<OutfitId>();
  const parts: { outfit: OutfitId; share: number; evidence: string[] }[] = [];
  for (const item of Array.isArray(o.blend) ? o.blend : []) {
    const r = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    const share = typeof r.share === "number" ? r.share : Number.parseFloat(cleanText(r.share));
    if (!isOutfitId(r.outfit) || seen.has(r.outfit) || !Number.isFinite(share) || share <= 0) continue;
    seen.add(r.outfit);
    parts.push({ outfit: r.outfit, share, evidence: exactPhrases(r.evidence, draft, 2) });
  }
  const total = parts.reduce((a, p) => a + p.share, 0);
  if (!parts.length || total <= 0) return null;
  // Whole percents that add up to exactly 100: round down, then hand the rest to the largest remainders.
  const exact = parts.map((p) => (p.share / total) * 100);
  const floors = exact.map(Math.floor);
  let left = 100 - floors.reduce((a, b) => a + b, 0);
  exact
    .map((x, i) => ({ i, rem: x - floors[i] }))
    .sort((a, b) => b.rem - a.rem)
    .forEach(({ i }) => {
      if (left > 0) {
        floors[i] += 1;
        left -= 1;
      }
    });
  const blend = parts
    .map((p, i) => ({ ...p, share: floors[i] }))
    .filter((p) => p.share > 0)
    .sort((a, b) => b.share - a.share);
  let look = normalizeLook(o.look);
  if (!look.length) look = [blend[0].outfit];
  return { blend, read: cleanText(o.read, 400), look, why: cleanText(o.why, 300), draft, at };
}

// ── Keeping what's on the device ──────────────────────────────

/**
 * Bring a saved wardrobe up to date. The first version wore one outfit at a time (`outfit`);
 * now every look is a list of layers.
 */
export function migrateVoiceState(saved: unknown): Record<string, unknown> {
  const s = (saved && typeof saved === "object" ? { ...(saved as Record<string, unknown>) } : {}) as Record<
    string,
    unknown
  >;
  const asLook = (r: Record<string, unknown>) => (Array.isArray(r.look) ? normalizeLook(r.look) : normalizeLook([r.outfit]));
  if (!Array.isArray(s.look)) s.look = normalizeLook([s.outfit]);
  delete s.outfit;
  if (Array.isArray(s.fittings)) {
    s.fittings = s.fittings
      .filter((f): f is Record<string, unknown> => Boolean(f) && typeof f === "object")
      .map(({ outfit: _o, ...f }) => ({ ...f, look: asLook({ ...f, outfit: _o }) }));
  }
  if (s.voice && typeof s.voice === "object") {
    const { outfit: _o, ...v } = s.voice as Record<string, unknown>;
    s.voice = { ...v, look: asLook({ ...v, outfit: _o }) };
  }
  if (!Array.isArray(s.days)) s.days = [];
  if (!Array.isArray(s.mirrors)) s.mirrors = [];
  return s;
}
