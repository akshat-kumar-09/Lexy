/**
 * Make it land: you know something in your head and need it to reach a particular person.
 * A situation holds who it's for, everything you've poured out about it (over days, if you
 * like), Lexy's read of it, and your reps — your own attempts, each scored for how it'll land.
 * Lexy coaches; it never writes the message for you.
 *
 * Shared by the server (lib/lexyTasks.ts) and the browser, so nothing here touches either.
 */

export const LAND_CHANGES = ["understand", "believe", "feel", "act"] as const;
export type LandChange = (typeof LAND_CHANGES)[number];

export const LAND_CHANGE_LABELS: Record<LandChange, string> = {
  understand: "Understand",
  believe: "Believe",
  feel: "Feel",
  act: "Act",
};

export const LAND_WHERE = ["in person", "text", "email", "letter", "call"] as const;
export type LandWhere = (typeof LAND_WHERE)[number];

export const LAND_WHERE_LABELS: Record<LandWhere, string> = {
  "in person": "In person",
  text: "Text",
  email: "Email",
  letter: "Letter",
  call: "Call",
};

export const LAND_FLAG_KINDS = ["heat", "check", "separate"] as const;
export type LandFlagKind = (typeof LAND_FLAG_KINDS)[number];

export interface LandGap {
  youSay: string;
  theyHear: string;
}

export interface LandMove {
  name: string;
  why: string;
  /** An example in their voice — an illustration, never the message. */
  line: string;
}

export interface LandFlag {
  kind: LandFlagKind;
  text: string;
}

export interface LandRead {
  /** The one sentence underneath everything they poured out. */
  core: string;
  gap: LandGap[];
  /** Their own strongest phrases, exactly as they wrote them. */
  keep: string[];
  moves: LandMove[];
  flags: LandFlag[];
  /** A question that would sharpen the next read, or "". */
  ask: string;
}

export interface LandRep {
  draft: string;
  /** 1–10: how well it will land with this person. */
  lands: number;
  theyHear: string;
  keep: string[];
  move: LandMove | null;
  at: string;
}

export interface LandPour {
  text: string;
  at: string;
}

export interface LandSituation {
  id: string;
  who: string;
  change: LandChange | null;
  where: LandWhere | null;
  pours: LandPour[];
  read: LandRead | null;
  /** How many pours the current read had seen — a newer pour means the read is out of date. */
  readOf: number;
  reps: LandRep[];
  createdAt: string;
  updatedAt: string;
}

/** A rep at or above this is ready to say. */
export const LANDS_READY = 8;

const str = (v: unknown, max = 600) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

const squash = (s: string) =>
  s
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .trim();

/** Phrases that really are in what they wrote (allowing for spacing, case and curly quotes). */
function exactPhrases(v: unknown, source: string, max: number): string[] {
  const hay = squash(source);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of Array.isArray(v) ? v : []) {
    const p = str(item, 240).replace(/^["“'‘]+|["”'’]+$/g, "");
    const k = squash(p);
    if (!p || seen.has(k) || !hay.includes(k)) continue;
    seen.add(k);
    out.push(p);
    if (out.length >= max) break;
  }
  return out;
}

function move(v: unknown): LandMove | null {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const name = str(o.name, 80);
  if (!name) return null;
  return { name, why: str(o.why, 400), line: str(o.line, 300) };
}

/** Keep the well-formed parts of a read; "keep" phrases must really be theirs. */
export function normalizeLandRead(raw: unknown, pours: string[]): LandRead {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const gap = (Array.isArray(o.gap) ? o.gap : [])
    .map((g) => {
      const r = (g ?? {}) as Record<string, unknown>;
      return { youSay: str(r.you_say, 300), theyHear: str(r.they_hear, 400) };
    })
    .filter((g) => g.youSay && g.theyHear)
    .slice(0, 5);
  const moves = (Array.isArray(o.moves) ? o.moves : [])
    .map(move)
    .filter((m): m is LandMove => m != null)
    .slice(0, 4);
  const flags = (Array.isArray(o.flags) ? o.flags : [])
    .map((f) => {
      const r = (f ?? {}) as Record<string, unknown>;
      const kind = (LAND_FLAG_KINDS as readonly string[]).includes(str(r.kind)) ? (str(r.kind) as LandFlagKind) : null;
      return kind ? { kind, text: str(r.text, 400) } : null;
    })
    .filter((f): f is LandFlag => f != null && Boolean(f.text))
    .slice(0, 3);
  return {
    core: str(o.core, 400),
    gap,
    keep: exactPhrases(o.keep, pours.join("\n"), 4),
    moves,
    flags,
    ask: str(o.ask, 240),
  };
}

/** Keep the well-formed parts of a rep's score; the score is a whole number from 1 to 10. */
export function normalizeLandRep(raw: unknown, draft: string, at: string): LandRep | null {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const n = typeof o.lands === "number" ? o.lands : Number.parseFloat(str(o.lands));
  if (!Number.isFinite(n)) return null;
  return {
    draft,
    lands: Math.min(10, Math.max(1, Math.round(n))),
    theyHear: str(o.they_hear, 400),
    keep: exactPhrases(o.keep, draft, 3),
    move: move(o.move),
    at,
  };
}

/** The best a situation has scored so far, or null before the first rep. */
export function bestLands(s: Pick<LandSituation, "reps">): number | null {
  return s.reps.length ? Math.max(...s.reps.map((r) => r.lands)) : null;
}

/** A short title for a situation: the core once Lexy has read it, otherwise the start of the first pour. */
export function situationTitle(s: Pick<LandSituation, "read" | "pours">): string {
  if (s.read?.core) return s.read.core;
  const first = s.pours[0]?.text.replace(/\s+/g, " ").trim() ?? "";
  return first.length > 90 ? `${first.slice(0, 88).trimEnd()}…` : first;
}
