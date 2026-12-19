import { PRE_BANK } from "@/lib/presuasion/bank";
import { isPrincipleId } from "@/lib/presuasion/ideas";
import type { OpenerItem, PreItem, PreJudgement, WorldId } from "@/lib/presuasion/types";
import { LEARNED_BOX, isDue, normalizeJudgement, type AreaStatus } from "@/lib/speech/engine";
import { seededShuffle } from "@/lib/speech/hash";
import type { ItemStat, Verdict } from "@/lib/speech/types";

/**
 * How Pre-suasion moves you forward: the same spaced review as the rest of Play (a missed
 * situation comes back tomorrow, a well-opened one later and later), progress by world, and
 * rounds that mix the worlds and end with an opening of your own.
 *
 * Shared by the server and the browser, so nothing here touches either.
 */

export const PRE_ROUND_SIZE = 6;

export interface WorldProgress {
  world: WorldId;
  total: number;
  seen: number;
  learned: number;
  due: number;
  status: AreaStatus;
}

export function worldProgress(world: WorldId, stats: Record<string, ItemStat>, today: string, bank: readonly PreItem[] = PRE_BANK): WorldProgress {
  const items = bank.filter((i) => i.world === world);
  let seen = 0;
  let learned = 0;
  let due = 0;
  for (const i of items) {
    const s = stats[i.id];
    if (!s) continue;
    seen += 1;
    if (s.box >= LEARNED_BOX) learned += 1;
    if (isDue(s, today)) due += 1;
  }
  const share = items.length ? learned / items.length : 0;
  const status: AreaStatus = seen === 0 ? "new" : share >= 0.8 ? "fluent" : share >= 0.4 ? "steady" : "learning";
  return { world, total: items.length, seen, learned, due, status };
}

function byDue(stats: Record<string, ItemStat>) {
  return (a: PreItem, b: PreItem) => {
    const sa = stats[a.id];
    const sb = stats[b.id];
    return (sa?.due ?? "").localeCompare(sb?.due ?? "") || (sa?.box ?? 0) - (sb?.box ?? 0);
  };
}

/** New situations, a world at a time, so a round never sits in one corner of life. */
function mixWorlds(list: PreItem[], seed: string): PreItem[] {
  const groups = new Map<WorldId, PreItem[]>();
  for (const i of seededShuffle(list, seed)) groups.set(i.world, [...(groups.get(i.world) ?? []), i]);
  const queues = seededShuffle([...groups.values()], `${seed}|worlds`);
  const out: PreItem[] = [];
  while (out.length < list.length) {
    for (const q of queues) {
      const next = q.shift();
      if (next) out.push(next);
    }
  }
  return out;
}

/**
 * A round of Pre-suasion, as item ids: what's due back, then new situations across the worlds
 * (or one world), then the least settled, and at the end a situation to open in your own words.
 */
export function buildPreRound(opts: {
  stats: Record<string, ItemStat>;
  today: string;
  world?: WorldId;
  size?: number;
  /** Changes the round when the same day needs another one. */
  salt?: string;
  bank?: readonly PreItem[];
}): string[] {
  const { stats, today, world, size = PRE_ROUND_SIZE, salt = "", bank = PRE_BANK } = opts;
  const seed = `${today}|pre|${world ?? "all"}|${salt}`;
  const pool = world ? bank.filter((i) => i.world === world) : [...bank];
  const openers = pool.filter((i) => i.kind === "opener");
  const opens = pool.filter((i) => i.kind === "open");
  const body = size - (opens.length ? 1 : 0);

  const picked: PreItem[] = [];
  const take = (list: PreItem[], n: number) => {
    for (const i of list) {
      if (n <= 0) break;
      if (picked.includes(i)) continue;
      picked.push(i);
      n -= 1;
    }
  };

  take(openers.filter((i) => isDue(stats[i.id], today)).sort(byDue(stats)), 2);
  take(mixWorlds(openers.filter((i) => !stats[i.id]), `${seed}|new`), body - picked.length);
  take(
    [...openers].sort((a, b) => (stats[a.id]?.box ?? 0) - (stats[b.id]?.box ?? 0) || byDue(stats)(a, b)),
    body - picked.length
  );

  const finale =
    opens.filter((i) => isDue(stats[i.id], today)).sort(byDue(stats))[0] ??
    seededShuffle(
      opens.filter((i) => !stats[i.id]),
      `${seed}|finale`
    )[0] ??
    [...opens].sort(byDue(stats))[0];

  const ids = seededShuffle(
    picked.map((i) => i.id),
    seed
  );
  if (finale) ids.push(finale.id);
  return ids.slice(0, size);
}

export interface Way {
  line: string;
  note: string;
  best: boolean;
}

/** An opener's ways in, in a stable shuffled order, with where the best one landed. */
export function shuffledWays(item: OpenerItem): { ways: Way[]; answer: number } {
  const all = item.options.map((line, i) => ({ line, note: item.notes[i] ?? "", best: i === 0 }));
  const ways = seededShuffle(all, item.id);
  return { ways, answer: ways.findIndex((w) => w.best) };
}

export const PRE_VERDICT_LABEL: Record<Verdict, string> = {
  elegant: "That opens the door",
  apt: "A good way in",
  almost: "Nearly there",
  not_yet: "Not yet",
};

export function normalizePreJudgement(raw: unknown, attempt: string): PreJudgement {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return { ...normalizeJudgement(raw, attempt), principle: isPrincipleId(o.principle) ? o.principle : null };
}

/** The best way in, in a line: what to remember from a situation that got away. */
export function bestLine(item: PreItem): string {
  return item.kind === "opener" ? item.options[0] : item.models[0];
}

