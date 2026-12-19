import type { WorldId } from "@/lib/presuasion/types";

/**
 * Play: short games for everyday speech. Shared by the server and the browser, so nothing here
 * touches either.
 */

export type AreaId =
  | "intensity"
  | "verbs"
  | "feelings"
  | "disagree"
  | "praise"
  | "asking"
  | "mixups"
  | "padding"
  | "linking"
  | "smalltalk";

export interface Area {
  id: AreaId;
  name: string;
  /** What it's for, in one line. */
  line: string;
  /** The idea to study first: a few principles, each with an example. */
  primer: { idea: string; example: string }[];
}

/** Pick the apt one: a sentence with a blank, or a situation and the lines you might say. */
export interface ChooseItem {
  kind: "choose";
  id: string;
  area: AreaId;
  /** The situation, when the item is about what to say. */
  context?: string;
  /** A sentence with ___ for the blank — absent when the options are whole lines. */
  prompt?: string;
  /** The answer is always first here; games shuffle them. */
  options: string[];
  why: string;
  /** A phrase worth taking into the day. */
  carry?: string;
}

/** Put words in order, weakest to strongest. */
export interface OrderItem {
  kind: "order";
  id: string;
  area: AreaId;
  /** Weakest first. */
  words: string[];
  /** What grows from one end to the other, e.g. "how cold". */
  scale: string;
  why: string;
}

/** Find the slip in a sentence. */
export interface MendItem {
  kind: "mend";
  id: string;
  area: AreaId;
  sentence: string;
  /** Exactly as it appears in the sentence. */
  slip: string;
  /** What it should be; empty when the slip should simply go. */
  fix: string;
  why: string;
}

/** Say a plain line better, aloud or typed. */
export interface ElevateItem {
  kind: "elevate";
  id: string;
  area: AreaId;
  context: string;
  plain: string;
  /** Good ways to say it — examples, never the only answer. */
  models: string[];
  carry?: string;
}

export type SpeechItem = ChooseItem | OrderItem | MendItem | ElevateItem;

/** How an answer went. "close" is an elevate line that nearly landed. */
export type Result = "right" | "close" | "wrong";

/** Where an item sits in its review: higher boxes come back less often. */
export interface ItemStat {
  box: number;
  /** Local date it comes back, YYYY-MM-DD. */
  due: string;
  seen: number;
  right: number;
  last: string;
}

/** Lexy's read of a line they said. */
export type Verdict = "elegant" | "apt" | "almost" | "not_yet";

export interface Judgement {
  verdict: Verdict;
  note: string;
  /** Their line, refined — their idea and voice kept. */
  polished: string;
}

/** A round in progress or done: the day's round, a round of one area, or a round of Pre-suasion. */
export interface RoundSession {
  date: string;
  /** Absent for the day's round. */
  area?: AreaId;
  /** Pre-suasion: the world the round keeps to, absent for a mix of all four. */
  world?: WorldId;
  ids: string[];
  results: Record<string, Result>;
  at: number;
  done: boolean;
}

/** The phrase taken from a daily round into the day. */
export interface Carry {
  date: string;
  phrase: string;
  /** Whether it came up in real conversation — null until they say. */
  used: boolean | null;
}

/** How one day of Play went. */
export interface DayTally {
  answered: number;
  right: number;
  close: number;
}

/** Everything Play remembers, kept on the device and, when signed in, on the account. */
export interface SpeechProgress {
  stats: Record<string, ItemStat>;
  days: Record<string, DayTally>;
  daily: RoundSession | null;
  free: RoundSession | null;
  /** The Pre-suasion round in progress or last done. */
  pre: RoundSession | null;
  /** Fresh games Lexy wrote, by area. */
  extra: Partial<Record<AreaId, SpeechItem[]>>;
  carry: Carry | null;
  /** How many carried phrases they've used out loud. */
  carried: number;
}
