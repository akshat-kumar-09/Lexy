import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PRE_BANK, preBankFor, preItem } from "../lib/presuasion/bank";
import { PRE_ROUND_SIZE, bestLine, buildPreRound, normalizePreJudgement, shuffledWays, worldProgress } from "../lib/presuasion/engine";
import { PRINCIPLE_IDS, WORLDS, WORLD_IDS, isPrincipleId, isWorldId } from "../lib/presuasion/ideas";
import type { OpenerItem } from "../lib/presuasion/types";
import { nextStat } from "../lib/speech/engine";
import type { ItemStat } from "../lib/speech/types";

const today = "2026-12-19";
const openers = PRE_BANK.filter((i): i is OpenerItem => i.kind === "opener");

describe("the situations of Pre-suasion", () => {
  it("are well-formed, with a unique id that names their world", () => {
    const ids = new Set<string>();
    for (const i of PRE_BANK) {
      assert.ok(!ids.has(i.id), `duplicate ${i.id}`);
      ids.add(i.id);
      assert.ok(i.id.startsWith(`pre-${i.world}:${i.kind}:`), i.id);
      assert.ok(i.id.length <= 120, i.id);
      assert.ok(isWorldId(i.world), i.id);
      assert.ok(isPrincipleId(i.principle), i.id);
      assert.ok(i.situation.length > 30 && i.situation === i.situation.trim(), i.id);
      if (i.kind === "opener") {
        assert.ok(i.options.length >= 3 && i.options.length <= 4, i.id);
        assert.equal(new Set(i.options).size, i.options.length, i.id);
        assert.equal(i.notes.length, i.options.length, i.id);
        assert.ok(i.notes.every((n) => n.length > 20), i.id);
      } else {
        assert.ok(i.aim.length > 10, i.id);
        assert.ok(i.models.length >= 2, i.id);
      }
    }
    assert.equal(preItem(PRE_BANK[3].id), PRE_BANK[3]);
    assert.equal(preItem("pre-venture:open:nope"), undefined);
  });

  it("cover every world, each with situations to pick from and to open in your own words", () => {
    for (const w of WORLD_IDS) {
      const items = preBankFor(w);
      assert.ok(items.filter((i) => i.kind === "opener").length >= 5, w);
      assert.ok(items.filter((i) => i.kind === "open").length >= 2, w);
    }
  });

  it("use every idea", () => {
    for (const p of PRINCIPLE_IDS) assert.ok(PRE_BANK.some((i) => i.principle === p), p);
  });

  it("don't give the answer away by its length", () => {
    const longest = openers.filter((i) => i.options[0].length === Math.max(...i.options.map((o) => o.length))).length;
    const share = longest / openers.length;
    assert.ok(share >= 0.25 && share <= 0.6, `the best way in is the longest in ${longest} of ${openers.length}`);
  });
});

describe("a round of Pre-suasion", () => {
  it("starts with new situations from across the worlds and ends with one to open yourself", () => {
    const ids = buildPreRound({ stats: {}, today });
    assert.equal(ids.length, PRE_ROUND_SIZE);
    assert.equal(new Set(ids).size, ids.length);
    const items = ids.map((id) => preItem(id)!);
    assert.ok(items.slice(0, -1).every((i) => i.kind === "opener"));
    assert.equal(items.at(-1)!.kind, "open");
    assert.ok(new Set(items.map((i) => i.world)).size >= 3, "a mix of worlds");
  });

  it("keeps to one world when asked", () => {
    const ids = buildPreRound({ stats: {}, today, world: "love" });
    assert.equal(ids.length, PRE_ROUND_SIZE);
    assert.ok(ids.every((id) => preItem(id)!.world === "love"));
  });

  it("brings back what's due before anything new", () => {
    const stats: Record<string, ItemStat> = {};
    const [a, b] = openers.slice(-2);
    stats[a.id] = nextStat(undefined, "wrong", "2026-12-18");
    stats[b.id] = nextStat(undefined, "wrong", "2026-12-17");
    const ids = buildPreRound({ stats, today, salt: "x" });
    assert.ok(ids.includes(a.id) && ids.includes(b.id));
  });

  it("still makes a full round once everything has been seen", () => {
    const stats: Record<string, ItemStat> = {};
    for (const i of PRE_BANK) stats[i.id] = nextStat(undefined, "right", "2026-12-18");
    const ids = buildPreRound({ stats, today });
    assert.equal(ids.length, PRE_ROUND_SIZE);
    assert.equal(preItem(ids.at(-1)!)!.kind, "open");
  });

  it("is the same for the same salt, and changes with it", () => {
    assert.deepEqual(buildPreRound({ stats: {}, today, salt: "1" }), buildPreRound({ stats: {}, today, salt: "1" }));
    const rounds = new Set(["1", "2", "3", "4"].map((salt) => buildPreRound({ stats: {}, today, salt }).join()));
    assert.ok(rounds.size > 1);
  });
});

describe("progress and Lexy's read", () => {
  it("counts a world as learned the way the rest of Play does", () => {
    const love = preBankFor("love");
    const stats: Record<string, ItemStat> = {
      [love[0].id]: nextStat(undefined, "right", today),
      [love[1].id]: nextStat(undefined, "wrong", "2026-12-18"),
    };
    const p = worldProgress("love", stats, today);
    assert.deepEqual(p, { world: "love", total: love.length, seen: 2, learned: 1, due: 1, status: "learning" });
    assert.equal(worldProgress("society", stats, today).status, "new");
    assert.equal(WORLDS.length, 4);
  });

  it("shuffles the ways in but always knows which is best, notes attached", () => {
    for (const item of openers) {
      const { ways, answer } = shuffledWays(item);
      assert.equal(ways[answer].line, item.options[0]);
      assert.equal(ways[answer].note, item.notes[0]);
      assert.equal(ways.filter((w) => w.best).length, 1);
      assert.deepEqual(shuffledWays(item), { ways, answer });
    }
    assert.equal(bestLine(openers[0]), openers[0].options[0]);
  });

  it("reads Lexy's judgement safely", () => {
    const j = normalizePreJudgement({ verdict: "apt", note: "  Warm,\n and clear. ", polished: "", principle: "moment" }, "Can we talk later?");
    assert.deepEqual(j, { verdict: "apt", note: "Warm, and clear.", polished: "Can we talk later?", principle: "moment" });
    assert.equal(normalizePreJudgement({ verdict: "brilliant", principle: "none" }, "x").verdict, "almost");
    assert.equal(normalizePreJudgement({ principle: "none" }, "x").principle, null);
    assert.equal(normalizePreJudgement(null, "x").principle, null);
  });
});
