import type { Judgement } from "@/lib/speech/types";

/**
 * Pre-suasion: the moment before a hard conversation. Inspired by Robert Cialdini's book
 * Pre-Suasion: what you say and do just before the ask shapes how the ask is heard. Shared by the
 * server and the browser, so nothing here touches either.
 */

export type WorldId = "venture" | "friendship" | "love" | "society";

export interface World {
  id: WorldId;
  name: string;
  line: string;
}

/** The ideas behind a good opening, in Lexy's own words. */
export type PrincipleId = "moment" | "spotlight" | "we" | "ask" | "weakspot" | "advice";

export interface Principle {
  id: PrincipleId;
  name: string;
  /** The idea, in a sentence or two. */
  idea: string;
  /** A line that shows it. */
  example: string;
}

/** A tricky situation and a few ways to begin: pick the best way in. */
export interface OpenerItem {
  kind: "opener";
  id: string;
  world: WorldId;
  situation: string;
  /** The best opening is always first here; games shuffle them. */
  options: string[];
  /** Why each opening works or doesn't, in the same order as options. */
  notes: string[];
  /** The idea the best opening shows. */
  principle: PrincipleId;
}

/** A tricky situation to begin in your own words, aloud or typed. */
export interface OpenItem {
  kind: "open";
  id: string;
  world: WorldId;
  situation: string;
  /** What the opening should do, in a line. */
  aim: string;
  /** Good ways to begin: examples, never the only answer. */
  models: string[];
  principle: PrincipleId;
}

export type PreItem = OpenerItem | OpenItem;

/** Lexy's read of an opening: the usual judgement, and the idea it used best, if any. */
export interface PreJudgement extends Judgement {
  principle: PrincipleId | null;
}
