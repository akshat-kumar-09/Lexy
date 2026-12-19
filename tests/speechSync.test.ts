import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { preBankFor } from "../lib/presuasion/bank";
import { bankFor } from "../lib/speech/bank";
import { nextStat, normalizeGenerated } from "../lib/speech/engine";
import { EMPTY_PROGRESS, KEEP_DAYS, mergeProgress, normalizeProgress, sameProgress, syncPlan } from "../lib/speech/sync";
import type { SpeechProgress } from "../lib/speech/types";

const today = "2026-12-17";
const [g1, g2, g3] = bankFor("praise").map((i) => i.id);
const [p1, p2] = preBankFor("love").map((i) => i.id);

const fresh = normalizeGenerated(
  {
    choose: [{ context: "", prompt: "She ___ across the room.", options: ["dashed", "went", "moved"], why: "Dashed carries speed." }],
    elevate: [{ context: "A commute", plain: "The train was slow.", models: ["The train crawled."] }],
  },
  "verbs"
);

function progress(over: Partial<SpeechProgress>): SpeechProgress {
  return { ...EMPTY_PROGRESS, ...over };
}

describe("reading Play progress from anywhere", () => {
  it("keeps what's well-formed and drops the rest", () => {
    const p = normalizeProgress({
      stats: {
        [g1]: { box: 2, due: "2026-12-20", seen: 1, right: 1, last: today },
        [g2]: { box: 99, due: "2026-12-20", seen: 1, right: 1, last: today },
        [g3]: { box: 1, due: "tomorrow", seen: 1, right: 0, last: today },
        ["x".repeat(500)]: { box: 1, due: today, seen: 1, right: 0, last: today },
      },
      days: { [today]: { answered: 8, right: 9, close: 3 }, nope: { answered: 1, right: 1, close: 0 } },
      daily: { date: today, ids: [g1, g2], results: { [g1]: "right", [g3]: "right", [g2]: "maybe" }, at: 7, done: false, area: "poetry" },
      free: { date: today, ids: [], results: {}, at: 0, done: false },
      extra: { verbs: fresh, poetry: fresh },
      carry: { date: today, phrase: "  Thank you,\n truly.  ", used: "yes" },
      carried: -4,
    });
    assert.deepEqual(Object.keys(p.stats), [g1]);
    assert.deepEqual(p.days, { [today]: { answered: 8, right: 8, close: 0 } });
    assert.deepEqual(p.daily, { date: today, ids: [g1, g2], results: { [g1]: "right" }, at: 0, done: false });
    assert.equal(p.free, null);
    assert.deepEqual(Object.keys(p.extra), ["verbs"]);
    assert.deepEqual(
      p.extra.verbs?.map((i) => i.id),
      fresh.map((i) => i.id)
    );
    assert.deepEqual(p.carry, { date: today, phrase: "Thank you, truly.", used: null });
    assert.equal(p.carried, 0);
  });

  it("won't keep a fresh game whose id doesn't match its text", () => {
    const tampered = [{ ...fresh[0], id: "verbs:lexy-choose:forged", options: ["a", "b", "c"] }];
    const p = normalizeProgress({ extra: { verbs: tampered } });
    assert.notEqual(p.extra.verbs?.[0].id, "verbs:lexy-choose:forged");
  });

  it("reads nothing as empty, and reads its own output unchanged", () => {
    assert.deepEqual(normalizeProgress(null), EMPTY_PROGRESS);
    assert.deepEqual(normalizeProgress("junk"), EMPTY_PROGRESS);
    const p = normalizeProgress({
      stats: { [g1]: nextStat(undefined, "right", today) },
      days: { [today]: { answered: 3, right: 2, close: 1 } },
      daily: { date: today, ids: [g1, g2], results: { [g1]: "right" }, at: 1, done: false },
      extra: { verbs: fresh },
      carry: { date: today, phrase: "Thank you.", used: true },
      carried: 3,
    });
    assert.deepEqual(normalizeProgress(JSON.parse(JSON.stringify(p))), p);
  });

  it("keeps only the most recent days", () => {
    const days = Object.fromEntries(
      Array.from({ length: KEEP_DAYS + 30 }, (_, i) => [new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), { answered: 1, right: 1, close: 0 }])
    );
    const p = normalizeProgress({ days });
    assert.equal(Object.keys(p.days).length, KEEP_DAYS);
    assert.ok(!("2026-01-01" in p.days));
  });
});

describe("Pre-suasion rounds", () => {
  it("are kept with their world, and a world Lexy doesn't know is dropped", () => {
    const p = normalizeProgress({
      stats: { [p1]: nextStat(undefined, "right", today) },
      pre: { date: today, world: "love", ids: [p1, p2], results: { [p1]: "right" }, at: 1, done: false },
    });
    assert.deepEqual(p.pre, { date: today, world: "love", ids: [p1, p2], results: { [p1]: "right" }, at: 1, done: false });
    assert.equal(p.stats[p1].box, 2);
    const odd = normalizeProgress({ pre: { date: today, world: "space", ids: [p1], results: {}, at: 0, done: false } });
    assert.equal(odd.pre?.world, undefined);
    assert.equal(normalizeProgress({ pre: { date: today, ids: [], results: {}, at: 0, done: false } }).pre, null);
  });

  it("combine like the other rounds: the one that's gone further wins", () => {
    const a = progress({ pre: { date: today, ids: [p1, p2], results: { [p1]: "right" }, at: 1, done: false } });
    const b = progress({ pre: { date: today, ids: [p1, p2], results: {}, at: 0, done: false } });
    assert.deepEqual(mergeProgress(a, b).pre, a.pre);
    assert.deepEqual(mergeProgress(b, a).pre, a.pre);
    assert.deepEqual(mergeProgress(EMPTY_PROGRESS, a).pre, a.pre);
  });
});

describe("combining two devices", () => {
  const phone = progress({
    stats: {
      [g1]: { box: 3, due: "2026-12-24", seen: 3, right: 3, last: today },
      [g2]: { box: 1, due: "2026-12-18", seen: 1, right: 0, last: "2026-12-16" },
    },
    days: { "2026-12-16": { answered: 8, right: 5, close: 1 }, [today]: { answered: 3, right: 3, close: 0 } },
    daily: { date: today, ids: [g1, g2, g3], results: { [g1]: "right", [g2]: "right" }, at: 2, done: false },
    extra: { verbs: [fresh[0]] },
    carry: { date: "2026-12-16", phrase: "Thank you for staying.", used: true },
    carried: 2,
  });
  const laptop = progress({
    stats: {
      [g1]: { box: 2, due: "2026-12-20", seen: 1, right: 1, last: "2026-12-16" },
      [g3]: { box: 2, due: "2026-12-20", seen: 1, right: 1, last: today },
    },
    days: { [today]: { answered: 1, right: 1, close: 0 } },
    daily: { date: today, ids: [g3, g1, g2], results: { [g3]: "right" }, at: 1, done: false },
    extra: { verbs: [fresh[0], fresh[1]] },
    carry: { date: "2026-12-16", phrase: "Thank you for staying.", used: null },
    carried: 1,
  });

  it("keeps whatever has gone further, from either side", () => {
    const m = mergeProgress(laptop, phone);
    assert.equal(m.stats[g1].seen, 3);
    assert.equal(m.stats[g2].seen, 1);
    assert.equal(m.stats[g3].seen, 1);
    assert.deepEqual(m.days[today], { answered: 3, right: 3, close: 0 });
    assert.equal(m.days["2026-12-16"].answered, 8);
    assert.deepEqual(m.daily?.ids, [g1, g2, g3]);
    assert.deepEqual(
      m.extra.verbs?.map((i) => i.id),
      fresh.map((i) => i.id)
    );
    assert.equal(m.carry?.used, true);
    assert.equal(m.carried, 2);
  });

  it("gives the same answer whichever way round, and doesn't change when synced again", () => {
    const ab = mergeProgress(laptop, phone);
    const ba = mergeProgress(phone, laptop);
    assert.deepEqual(ab.stats, ba.stats);
    assert.deepEqual(ab.days, ba.days);
    assert.deepEqual(ab.daily, ba.daily);
    assert.deepEqual(ab.carry, ba.carry);
    assert.ok(sameProgress(mergeProgress(ab, phone), ab));
    assert.ok(sameProgress(mergeProgress(laptop, ab), mergeProgress(ab, ab)));
  });

  it("lets a newer day's round replace yesterday's", () => {
    const tomorrow = progress({ daily: { date: "2026-12-18", ids: [g1], results: {}, at: 0, done: false } });
    assert.equal(mergeProgress(phone, tomorrow).daily?.date, "2026-12-18");
    assert.equal(mergeProgress(tomorrow, phone).daily?.date, "2026-12-18");
  });

  it("adds a first device to an empty account without losing anything", () => {
    assert.ok(sameProgress(mergeProgress(EMPTY_PROGRESS, phone), phone));
  });
});

describe("a device reading the account", () => {
  const played = progress({ stats: { [g1]: nextStat(undefined, "right", today) }, days: { [today]: { answered: 1, right: 1, close: 0 } } });

  it("fills a brand-new account from the device", () => {
    assert.deepEqual(syncPlan(null, played), { merged: played, send: true });
  });

  it("takes in the account and sends nothing when the device has nothing new", () => {
    const plan = syncPlan(played, EMPTY_PROGRESS);
    assert.ok(sameProgress(plan.merged, played));
    assert.equal(plan.send, false);
  });

  it("sends back what the device played since", () => {
    const more = progress({ ...played, stats: { ...played.stats, [g2]: nextStat(undefined, "wrong", today) } });
    const plan = syncPlan(played, more);
    assert.equal(plan.send, true);
    assert.ok(plan.merged.stats[g2]);
  });
});
