import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bestLands, normalizeLandRead, normalizeLandRep, situationTitle, type LandSituation } from "../lib/land";
import { buildLexyTask, type BuiltLexyTask } from "../lib/lexyTasks";

function built(task: string, input: unknown): BuiltLexyTask {
  const r = buildLexyTask(task, input);
  if ("error" in r) assert.fail(`expected ${task} to build, got: ${r.error}`);
  return r;
}

function refused(task: string, input: unknown): string {
  const r = buildLexyTask(task, input);
  assert.ok("error" in r, `expected ${task} to be refused`);
  return r.error;
}

const pours = [
  "He thinks my scanner is slower. It isn't — his way takes a month, mine takes a week.",
  "Half the products aren't online, so scanning the barcode, price and image is the only way.",
];

describe("Make it land: the read", () => {
  it("gives Lexy who it's for, what should change, where, and every pour in order", () => {
    const b = built("land-read", { who: "The owner, 36", change: "believe", where: "in person", pours });
    const content = String(b.content);
    assert.match(content, /Who it's for: The owner, 36/);
    assert.match(content, /they should believe something/);
    assert.match(content, /Where they'll say it: in person/);
    assert.ok(content.indexOf("--- 1 ---") < content.indexOf("--- 2 ---"));
    assert.match(content, /his way takes a month/);
    assert.equal(b.output, "json");
    assert.equal(b.effort, "medium");
    assert.equal(b.cost, 3);
  });

  it("lets Lexy infer what should change when it isn't said, and ignores made-up choices", () => {
    const content = String(built("land-read", { who: "Mum", change: "obey", where: "carrier pigeon", pours }).content);
    assert.match(content, /\(not said — infer it\)/);
    assert.match(content, /Where they'll say it: \(not said\)/);
  });

  it("needs someone to say it to and something to say", () => {
    refused("land-read", { pours });
    refused("land-read", { who: "Mum", pours: [] });
    refused("land-read", { who: "Mum", pours: ["   ", 42] });
  });

  it("keeps the newest pours when there's too much to send", () => {
    const old = "o".repeat(7000);
    const mid = "m".repeat(7000);
    const recent = "r".repeat(7000);
    const latest = "l".repeat(7000);
    const content = String(built("land-read", { who: "Mum", pours: [old, mid, recent, latest] }).content);
    assert.doesNotMatch(content, /ooooo/);
    assert.match(content, /lllll/);
  });

  it("tells Lexy never to write the message for them", () => {
    const b = built("land-read", { who: "Mum", pours });
    assert.match(b.system ?? "", /never/i);
  });
});

describe("Make it land: a rep", () => {
  it("judges the rep against the situation and the core", () => {
    const b = built("land-rep", {
      who: "The owner",
      pours,
      core: "My way is faster, and I want to show you.",
      draft: "Can I show you the numbers for ten minutes?",
    });
    const content = String(b.content);
    assert.match(content, /The core of what they need to land: My way is faster/);
    assert.match(content, /Their rep:\n"""Can I show you the numbers for ten minutes\?"""/);
    assert.equal(b.effort, "low");
    assert.equal(b.cost, 2);
  });

  it("needs a rep", () => {
    refused("land-rep", { who: "The owner", pours, draft: "  " });
  });
});

describe("Make it land: reading Lexy's reply", () => {
  it("keeps only the phrases they really wrote", () => {
    const read = normalizeLandRead(
      {
        core: "My way is four times faster.",
        gap: [{ you_say: "It isn't slower", they_hear: "You're wrong" }, { you_say: "", they_hear: "x" }],
        keep: ["his way takes a month", "“Half the products aren't online”", "a line Lexy invented"],
        moves: [{ name: "Lead with the week", why: "Time is what he counts.", line: "One week, not a month." }, { why: "no name" }],
        flags: [{ kind: "heat", text: "Still angry about the rent." }, { kind: "panic", text: "?" }],
        ask: "What does he care about most?",
      },
      pours
    );
    assert.equal(read.core, "My way is four times faster.");
    assert.equal(read.gap.length, 1);
    assert.deepEqual(read.keep, ["his way takes a month", "Half the products aren't online"]);
    assert.deepEqual(read.moves.map((m) => m.name), ["Lead with the week"]);
    assert.deepEqual(read.flags, [{ kind: "heat", text: "Still angry about the rent." }]);
    assert.equal(read.ask, "What does he care about most?");
  });

  it("copes with a reply that isn't the right shape", () => {
    const read = normalizeLandRead("nonsense", pours);
    assert.deepEqual(read, { core: "", gap: [], keep: [], moves: [], flags: [], ask: "" });
  });

  it("scores a rep as a whole number from 1 to 10", () => {
    const at = "2026-12-02T10:00:00.000Z";
    assert.equal(normalizeLandRep({ lands: 7.6, they_hear: "ok" }, "draft", at)?.lands, 8);
    assert.equal(normalizeLandRep({ lands: "11" }, "draft", at)?.lands, 10);
    assert.equal(normalizeLandRep({ lands: -3 }, "draft", at)?.lands, 1);
    assert.equal(normalizeLandRep({ lands: "high" }, "draft", at), null);
    const rep = normalizeLandRep(
      { lands: 6, keep: ["ten minutes", "invented"], move: { name: "Ask first", why: "", line: "" } },
      "Can I have ten minutes?",
      at
    );
    assert.deepEqual(rep?.keep, ["ten minutes"]);
    assert.equal(rep?.move?.name, "Ask first");
    assert.equal(rep?.at, at);
  });
});

describe("Make it land: situations", () => {
  const base: LandSituation = {
    id: "s1",
    who: "The owner",
    change: null,
    where: null,
    pours: [{ text: pours[0], at: "2026-12-01T09:00:00.000Z" }],
    read: null,
    readOf: 0,
    reps: [],
    createdAt: "2026-12-01T09:00:00.000Z",
    updatedAt: "2026-12-01T09:00:00.000Z",
  };

  it("is titled by its core once read, and by its first words before", () => {
    assert.match(situationTitle(base), /^He thinks my scanner is slower/);
    assert.ok(situationTitle({ ...base, pours: [{ text: "x".repeat(200), at: "" }] }).endsWith("…"));
    const read = normalizeLandRead({ core: "My way is faster.", moves: [{ name: "m" }] }, pours);
    assert.equal(situationTitle({ ...base, read }), "My way is faster.");
  });

  it("remembers the best rep", () => {
    assert.equal(bestLands(base), null);
    const rep = (lands: number) => ({ draft: "", lands, theyHear: "", keep: [], move: null, at: "" });
    assert.equal(bestLands({ reps: [rep(4), rep(8), rep(6)] }), 8);
  });
});
