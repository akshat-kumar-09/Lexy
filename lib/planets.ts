import type { OrbId } from "@/lib/orbs";

/**
 * The solar system of English. Every planet is the best at one power of language, coaches in a
 * voice of its own, and carries one true fact that is its lesson. The seven you can see without a
 * telescope each rule a day of the week, as they do in Hindi and in English. Earth has no day
 * because it's where you stand. Uranus and Neptune can't be seen without a telescope, so they're
 * found later.
 *
 * Shared by the server and the browser, so nothing here touches either.
 */

export type PlanetId =
  | "sun"
  | "mercury"
  | "venus"
  | "earth"
  | "moon"
  | "mars"
  | "jupiter"
  | "saturn"
  | "uranus"
  | "neptune";

export interface Planet {
  id: PlanetId;
  name: string;
  glyph: string;
  /** Its name in jyotish. */
  graha: string;
  /** Who it is, in two or three words. */
  title: string;
  /** The power it's the best at, in a word or two — set under its name on Home. */
  power: string;
  /** What it's the GOAT at, in a sentence. */
  goat: string;
  /** One true fact about it, which is also its lesson. */
  truth: string;
  /** How it coaches you. */
  voice: string;
  /** The day it rules, 0 = Sunday … 6 = Saturday; null when it has no day. */
  day: number | null;
  /** Lexy's pages that belong to it; the first is where it sends you. */
  orbs: OrbId[];
  /** What it dares you to do out in the world, easiest first. */
  dares: readonly [string, string, string];
  /** Visible from the start, or found later on. */
  seen: "always" | "later";
}

export const PLANETS: readonly Planet[] = [
  {
    id: "sun",
    name: "The Sun",
    glyph: "☉",
    graha: "Surya",
    title: "the self",
    power: "your words",
    goat: "Your own language: every word you keep, and how much you love it.",
    truth: "Everything else orbits it, and shines by its light.",
    voice: "Warm, and proud of you. It remembers every word you've kept.",
    day: 0,
    orbs: ["lexicon"],
    dares: [
      "Use your favourite word of the week, out loud, today.",
      "Tell someone about a word you love, and why.",
      "Write one line that could only have come from you, and send it to someone.",
    ],
    seen: "always",
  },
  {
    id: "mercury",
    name: "Mercury",
    glyph: "☿",
    graha: "Budh",
    title: "the messenger",
    power: "wit",
    goat: "Wit: the right word, right now. Quick replies, a phrase turned on the spot.",
    truth: "The fastest planet: a year there lasts 88 days. In jyotish, Budh rules speech itself.",
    voice: "Quick and playful. It teases you a little.",
    day: 3,
    orbs: ["phrases"],
    dares: [
      "Make someone smile with one line of your own in a message.",
      "Make someone laugh out loud with a line of your own.",
      "When something catches you off guard, answer with a turn of phrase instead of a shrug.",
    ],
    seen: "always",
  },
  {
    id: "venus",
    name: "Venus",
    glyph: "♀",
    graha: "Shukra",
    title: "the artist",
    power: "beauty",
    goat: "Beauty and charm: images, rhythm, the line people remember.",
    truth:
      "The brightest planet in our sky. In the myths, Shukra alone knew the mantra that brings the dead back to life. Here it brings dead sentences back.",
    voice: "Lush and romantic. It hears how every sentence sounds.",
    day: 5,
    orbs: ["metaphors"],
    dares: [
      "Give one compliment so exact the person remembers it.",
      "Describe something you saw today to someone, in one image.",
      "Tell someone what they mean to you, in a sentence worth keeping.",
    ],
    seen: "always",
  },
  {
    id: "earth",
    name: "Earth",
    glyph: "♁",
    graha: "Prithvi",
    title: "you",
    power: "your voice",
    goat: "Sounding like yourself.",
    truth: "The only planet we know of with life. Words only come alive in a voice.",
    voice: "It's you.",
    day: null,
    orbs: ["voice"],
    dares: [
      "Say something today exactly the way you'd say it, not the way you think you should.",
      "Notice one line today that sounded most like you.",
      "Write something in the look you love most, and send it.",
    ],
    seen: "always",
  },
  {
    id: "moon",
    name: "The Moon",
    glyph: "☾",
    graha: "Chandra",
    title: "the mind",
    power: "feelings",
    goat: "Knowing what you feel. Every word you hold for a feeling adds a colour to your life.",
    truth: "It moves every ocean on Earth without touching one. Name a feeling, and you can steer it.",
    voice: "Gentle and unhurried. It never judges.",
    day: 1,
    orbs: ["articulate", "scribble"],
    dares: [
      "Tell one person how you feel today, in a word more exact than “fine” or “good”.",
      "Name a feeling out loud the moment you notice it.",
      "Tell someone the feeling under the feeling: what's really going on.",
    ],
    seen: "always",
  },
  {
    id: "mars",
    name: "Mars",
    glyph: "♂",
    graha: "Mangal",
    title: "the warrior",
    power: "courage",
    goat: "Courage: the ask, the no, the disagreement, said so it lands.",
    truth: "Its two moons are Phobos and Deimos: Fear and Dread. Mars never loses them. It carries them.",
    voice: "Blunt and brave. No patience for “just” and “sorry”.",
    day: 2,
    orbs: ["land"],
    dares: [
      "Say one thing today you'd normally swallow.",
      "Disagree with someone, kindly and clearly, without softening it into nothing.",
      "Ask for the thing you've been putting off asking for.",
    ],
    seen: "always",
  },
  {
    id: "jupiter",
    name: "Jupiter",
    glyph: "♃",
    graha: "Guru",
    title: "the guru",
    power: "range",
    goat: "Range: knowing words in depth, and explaining anything so it's understood.",
    truth: "It has more than twice the mass of all the other planets put together.",
    voice: "Generous. It always has the story behind a word.",
    day: 4,
    orbs: ["dive"],
    dares: [
      "Teach someone one thing today, in plain words.",
      "Explain something you know well so a twelve-year-old would get it.",
      "Explain the hardest idea in your work to someone outside it, until they get it.",
    ],
    seen: "always",
  },
  {
    id: "saturn",
    name: "Saturn",
    glyph: "♄",
    graha: "Shani",
    title: "the taskmaster",
    power: "economy",
    goat: "Economy: exactly what you mean, and nothing extra.",
    truth: "Its rings span hundreds of thousands of kilometres, and in most places they're about ten metres thick.",
    voice: "Strict and sparing. It never praises cheaply, and it rewards patience.",
    day: 6,
    orbs: ["sharpen"],
    dares: [
      "Send every message today in half the words you'd normally use.",
      "Put your main point in your first sentence, every time today.",
      "Give a one-sentence answer to something you'd usually ramble about.",
    ],
    seen: "always",
  },
  {
    id: "uranus",
    name: "Uranus",
    glyph: "♅",
    graha: "Arun",
    title: "the rebel",
    power: "originality",
    goat: "Originality: coining words, breaking a rule on purpose, saying it the way nobody has.",
    truth: "It rolls around the Sun on its side, so it sees everything sideways.",
    voice: "Odd and contrarian.",
    day: null,
    orbs: [],
    dares: [
      "Say something ordinary in a way nobody has.",
      "Coin a word for something that has no name, and use it with someone.",
      "Break a rule of grammar on purpose, and make it work.",
    ],
    seen: "later",
  },
  {
    id: "neptune",
    name: "Neptune",
    glyph: "♆",
    graha: "Varun",
    title: "the deep",
    power: "subtext",
    goat: "Subtext: what's meant but not said. Hearing it, and leaving it.",
    truth:
      "It was found with maths before anyone saw it. Astronomers saw Uranus tugged off course, and worked out where the unseen planet had to be.",
    voice: "Quiet. It answers with questions.",
    day: null,
    orbs: [],
    dares: [
      "In one conversation today, listen for what wasn't said.",
      "Say something without saying it, and see if they hear it.",
      "Answer the question under someone's question.",
    ],
    seen: "later",
  },
];

export function planetById(id: PlanetId): Planet {
  return PLANETS.find((p) => p.id === id)!;
}

export function isPlanetId(v: unknown): v is PlanetId {
  return typeof v === "string" && PLANETS.some((p) => p.id === v);
}

/** The planet a Lexy page belongs to. */
export function planetOfOrb(orb: OrbId): Planet | null {
  return PLANETS.find((p) => p.orbs.includes(orb)) ?? null;
}

/** Who rules each day of the week, Sunday first. */
export const WEEK: readonly PlanetId[] = ["sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn"];

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
/** The same days in Hindi, each named for its planet. */
export const VAAR = ["Ravivar", "Somvar", "Mangalvar", "Budhvar", "Guruvar", "Shukravar", "Shanivar"] as const;

/** A local calendar date (YYYY-MM-DD) as a Date at noon, clear of any daylight-saving edge. */
export function dateAtNoon(date: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return new Date(NaN);
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12);
}

export function weekdayOf(date: string): number {
  return dateAtNoon(date).getDay();
}

/** The planet that rules a date. */
export function rulerOf(date: string): Planet {
  return planetById(WEEK[weekdayOf(date)] ?? "sun");
}

// ── The real Moon ─────────────────────────────────────────────

/** Days from one new moon to the next. */
export const SYNODIC_DAYS = 29.530588853;
/** A new moon astronomers timed: 6 January 2000, 18:14 UTC. */
const KNOWN_NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);
const DAY_MS = 86_400_000;

/** How far through its cycle the Moon is: 0 is new, 0.5 is full. Good to within a day. */
export function moonPhase(ms: number): number {
  const days = (ms - KNOWN_NEW_MOON) / DAY_MS;
  const f = (days / SYNODIC_DAYS) % 1;
  return f < 0 ? f + 1 : f;
}

/** When the cycle the Moon is in began: the last new moon. */
export function lastNewMoon(ms: number): number {
  return ms - moonPhase(ms) * SYNODIC_DAYS * DAY_MS;
}

/** When the next new moon comes. */
export function nextNewMoon(ms: number): number {
  return lastNewMoon(ms) + SYNODIC_DAYS * DAY_MS;
}

/** Which night of the Moon's cycle it is, from 1 (new) to 30. */
export function nightOfMoon(ms: number): number {
  return Math.min(30, Math.floor(moonPhase(ms) * SYNODIC_DAYS) + 1);
}

export function moonPhaseName(phase: number): string {
  const p = ((phase % 1) + 1) % 1;
  if (p < 0.0339 || p >= 0.9661) return "New moon";
  if (p < 0.2161) return "Waxing crescent";
  if (p < 0.2839) return "First quarter";
  if (p < 0.4661) return "Waxing gibbous";
  if (p < 0.5339) return "Full moon";
  if (p < 0.7161) return "Waning gibbous";
  if (p < 0.7839) return "Last quarter";
  return "Waning crescent";
}

/**
 * The lit part of a moon of radius `r` centred on 0,0, as an SVG path: lit on the right while it
 * waxes and on the left while it wanes, as it looks from the northern hemisphere.
 */
export function moonLitPath(phase: number, r: number): string {
  const p = ((phase % 1) + 1) % 1;
  const waxing = p < 0.5;
  const rx = Math.abs(Math.cos(p * Math.PI * 2)) * r;
  const bulgesRight = waxing ? p < 0.25 : p < 0.75;
  const f = (n: number) => Number(n.toFixed(3));
  return [
    `M0 ${f(-r)}`,
    `A${f(r)} ${f(r)} 0 0 ${waxing ? 1 : 0} 0 ${f(r)}`,
    `A${f(rx)} ${f(r)} 0 0 ${bulgesRight ? 0 : 1} 0 ${f(-r)}`,
    "Z",
  ].join("");
}

/** How much of the Moon is lit, from 0 (new) to 1 (full). */
export function moonLit(phase: number): number {
  return (1 - Math.cos(phase * Math.PI * 2)) / 2;
}

/** "Mercury's day", "the Moon's day". */
export function planetsDay(p: Planet): string {
  return `${p.name.startsWith("The ") ? `the ${p.name.slice(4)}` : p.name}'s day`;
}

/** "Mercury", "the Moon", for the middle of a sentence. */
export function planetInSentence(p: Planet): string {
  return p.name.startsWith("The ") ? `the ${p.name.slice(4)}` : p.name;
}
