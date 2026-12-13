import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { addDays } from "../lib/recall";
import { AREAS, isAreaId } from "../lib/speech/areas";
import { BANK, bankFor } from "../lib/speech/bank";
import {
  INTERVALS,
  LEARNED_BOX,
  ROUND_SIZE,
  WORD_REF,
  areaProgress,
  buildRound,
  focusArea,
  isSlip,
  mended,
  nextStat,
  normalizeGenerated,
  normalizeJudgement,
  pickCarry,
  shuffledChoice,
  tokens,
  verdictResult,
  weekSummary,
  wordChoice,
} from "../lib/speech/engine";
import { seededShuffle } from "../lib/speech/hash";
import type { ItemStat, MendItem, SpeechItem } from "../lib/speech/types";
import type { LexiconWord } from "../lib/types";

const today = "2026-12-13";

const word = (w: string, rating = 8, definition = `${w} means something`): LexiconWord => ({
  word: w,
  pronunciation: "",
  part_of_speech: "",
  definition,
  example: "",
  origin: "",
  rating,
  added: "2026-12-01",
  source: "search",
});

describe("the hand-written games", () => {
  it("give every area a primer and games of its own", () => {
    assert.equal(AREAS.length, 10);
    for (const a of AREAS) {
      assert.ok(a.primer.length >= 3, a.id);
      const items = bankFor(a.id);
      assert.ok(items.length >= 10, `${a.id} has ${items.length}`);
      assert.ok(items.some((i) => i.kind === "choose" || i.kind === "mend"), a.id);
    }
    assert.ok(BANK.every((i) => isAreaId(i.area)));
  });

  it("never share an id", () => {
    const ids = BANK.map((i) => i.id);
    assert.equal(new Set(ids).size, ids.length);
  });

  it("are well-formed, kind by kind", () => {
    for (const i of BANK) {
      if (i.kind === "choose") {
        assert.ok(i.options.length >= 2 && i.options.length <= 4, i.id);
        assert.equal(new Set(i.options.map((o) => o.toLowerCase())).size, i.options.length, `duplicate option in ${i.id}`);
        assert.ok(i.prompt ? i.prompt.includes("___") : Boolean(i.context), `no blank or situation in ${i.id}`);
        assert.ok(i.why.length > 20, i.id);
      } else if (i.kind === "mend") {
        assert.ok(i.sentence.includes(i.slip), `slip not in sentence: ${i.sentence}`);
        assert.notEqual(mended(i), i.sentence, i.id);
      } else if (i.kind === "order") {
        assert.ok(i.words.length >= 3, i.id);
      } else {
        assert.ok(i.models.length >= 1 && i.plain && i.context, i.id);
      }
    }
  });
});

describe("spaced review", () => {
  it("counts a first right answer as learned and brings it back in a few days", () => {
    const s = nextStat(undefined, "right", today);
    assert.equal(s.box, LEARNED_BOX);
    assert.equal(s.due, addDays(today, INTERVALS[LEARNED_BOX]));
    assert.deepEqual([s.seen, s.right], [1, 1]);
  });

  it("brings a miss back tomorrow, and climbs as it sticks", () => {
    assert.deepEqual(nextStat(undefined, "wrong", today), { box: 1, due: addDays(today, 1), seen: 1, right: 0, last: today });
    const settled: ItemStat = { box: 4, due: today, seen: 4, right: 4, last: "2026-11-27" };
    assert.equal(nextStat(settled, "right", today).box, 5);
    assert.equal(nextStat({ ...settled, box: 5 }, "right", today).box, 5);
    assert.equal(nextStat(settled, "wrong", today).box, 1);
    const close = nextStat(settled, "close", today);
    assert.equal(close.box, 4);
    assert.equal(close.due, addDays(today, 1));
  });
});

describe("mastery", () => {
  const items = bankFor("disagree");

  it("moves from not started to fluent as games are learned", () => {
    assert.equal(areaProgress("disagree", BANK, {}, today).status, "new");
    const stats: Record<string, ItemStat> = {};
    stats[items[0].id] = nextStat(undefined, "wrong", today);
    assert.equal(areaProgress("disagree", BANK, stats, today).status, "learning");
    for (const i of items.slice(0, Math.ceil(items.length * 0.5))) stats[i.id] = nextStat(undefined, "right", today);
    assert.equal(areaProgress("disagree", BANK, stats, today).status, "steady");
    for (const i of items) stats[i.id] = nextStat(undefined, "right", today);
    const p = areaProgress("disagree", BANK, stats, today);
    assert.equal(p.status, "fluent");
    assert.equal(p.learned, p.total);
  });

  it("starts with the first area, and isn't pulled away by one game from elsewhere", () => {
    assert.equal(focusArea(BANK, {}, today), "intensity");
    const stats: Record<string, ItemStat> = {};
    for (const i of bankFor("feelings").slice(0, 5)) stats[i.id] = nextStat(undefined, i === bankFor("feelings")[0] ? "wrong" : "right", today);
    stats[bankFor("asking")[0].id] = nextStat(undefined, "wrong", today);
    assert.equal(focusArea(BANK, stats, today), "feelings");
  });

  it("works on a started area before opening a new one", () => {
    const stats: Record<string, ItemStat> = {};
    stats[items[0].id] = nextStat(undefined, "wrong", today);
    assert.equal(focusArea(BANK, stats, today), "disagree");
    // Once it's past halfway, a fresh area takes over.
    for (const i of items.slice(0, Math.ceil(items.length * 0.7))) stats[i.id] = nextStat(undefined, "right", today);
    assert.notEqual(focusArea(BANK, stats, today), "disagree");
  });
});

describe("the day's round", () => {
  const words = ["lucid", "brisk", "tepid", "ardent", "wistful"].map((w) => word(w));

  it("is the same all day, and has eight games ending with a line to say better", () => {
    const a = buildRound({ items: BANK, stats: {}, today, words });
    const b = buildRound({ items: BANK, stats: {}, today, words });
    assert.deepEqual(a, b);
    assert.equal(a.length, ROUND_SIZE);
    assert.equal(new Set(a).size, a.length);
    const last = BANK.find((i) => i.id === a[a.length - 1]);
    assert.equal(last?.kind, "elevate");
    assert.equal(a.filter((id) => id.startsWith(WORD_REF)).length, 1);
  });

  it("leans on the focus area and brings back what's due first", () => {
    const missed = bankFor("praise")[0];
    const stats: Record<string, ItemStat> = { [missed.id]: { box: 1, due: today, seen: 1, right: 0, last: "2026-12-12" } };
    const round = buildRound({ items: BANK, stats, today });
    assert.ok(round.includes(missed.id));
    const focus = focusArea(BANK, stats, today);
    const fromFocus = round.filter((id) => BANK.find((i) => i.id === id)?.area === focus);
    assert.ok(fromFocus.length >= 3, `${fromFocus.length} from ${focus}`);
  });

  it("mixes the kinds of game", () => {
    const kindsIn = (area: "feelings" | "intensity" | "padding" | "mixups") =>
      new Set(buildRound({ items: BANK, stats: {}, today, area }).map((id) => BANK.find((i) => i.id === id)?.kind));
    for (const area of ["feelings", "intensity", "padding"] as const) assert.equal(kindsIn(area).size, 3, area);
    assert.deepEqual([...kindsIn("mixups")].sort(), ["choose", "mend"]);
  });

  it("leaves your words out until there are enough to choose from", () => {
    const round = buildRound({ items: BANK, stats: {}, today, words: words.slice(0, 3) });
    assert.ok(!round.some((id) => id.startsWith(WORD_REF)));
  });

  it("keeps an area round to its area", () => {
    const round = buildRound({ items: BANK, stats: {}, today, area: "mixups" });
    assert.ok(round.length >= 6);
    assert.ok(round.every((id) => BANK.find((i) => i.id === id)?.area === "mixups"));
  });

  it("still has games once everything's been seen", () => {
    const stats: Record<string, ItemStat> = {};
    for (const i of BANK) stats[i.id] = { box: 3, due: "2027-01-01", seen: 2, right: 2, last: today };
    assert.equal(buildRound({ items: BANK, stats, today }).length, ROUND_SIZE);
  });
});

describe("inside the games", () => {
  it("shuffles options the same way every time and tracks the answer", () => {
    const item = BANK.find((i) => i.kind === "choose" && i.options.length === 4);
    assert.ok(item && item.kind === "choose");
    const a = shuffledChoice(item);
    assert.deepEqual(a, shuffledChoice(item));
    assert.equal(a.options[a.answer], item.options[0]);
  });

  it("knows which tapped word is the slip", () => {
    const item = BANK.find((i) => i.kind === "mend" && i.slip === "like totally") as MendItem;
    const toks = tokens(item.sentence);
    assert.deepEqual(
      toks.filter((t) => isSlip(item, t)).map((t) => t.text),
      ["like", "totally"]
    );
    assert.equal(mended(item), "I was exhausted after the trip.");
  });

  it("mends a slip that should simply go, and one that's replaced", () => {
    const go = BANK.find((i) => i.kind === "mend" && i.slip.startsWith("This might be")) as MendItem;
    assert.equal(mended(go), "Why are we waiting?");
    const swap = BANK.find((i) => i.kind === "mend" && i.slip === "Me and Sam") as MendItem;
    assert.equal(mended(swap), "Sam and I are going to the cinema tonight.");
  });

  it("makes a game of a kept word, from your other words", () => {
    const words = ["lucid", "brisk", "tepid", "ardent"].map((w) => word(w));
    const g = wordChoice(`${WORD_REF}lucid`, words);
    assert.ok(g);
    assert.equal(g.options.length, 4);
    assert.equal(g.options[g.answer], "lucid");
    assert.equal(wordChoice(`${WORD_REF}lucid`, words.slice(0, 3)), null);
    assert.equal(wordChoice(`${WORD_REF}lucid`, [word("lucid", 3), ...words.slice(1), word("calm")])?.word, undefined);
  });

  it("chooses a phrase to carry from the round", () => {
    const items = BANK.filter((i) => i.area === "disagree").slice(0, 3) as SpeechItem[];
    const withCarry = items.find((i) => i.kind === "choose" && i.carry);
    assert.ok(withCarry && withCarry.kind === "choose");
    assert.equal(pickCarry(items, { [withCarry.id]: "right" }), withCarry.carry);
  });

  it("shuffles the same way for the same seed", () => {
    assert.deepEqual(seededShuffle([1, 2, 3, 4, 5], "x"), seededShuffle([1, 2, 3, 4, 5], "x"));
    assert.deepEqual([...seededShuffle([1, 2, 3, 4, 5], "y")].sort(), [1, 2, 3, 4, 5]);
  });
});

describe("Lexy's read of a line", () => {
  it("turns a verdict into a result", () => {
    assert.equal(verdictResult("elegant"), "right");
    assert.equal(verdictResult("apt"), "right");
    assert.equal(verdictResult("almost"), "close");
    assert.equal(verdictResult("not_yet"), "wrong");
  });

  it("survives a broken reply", () => {
    assert.deepEqual(normalizeJudgement({ verdict: "superb", note: "  Nice.  " }, "my line"), { verdict: "almost", note: "Nice.", polished: "my line" });
    assert.deepEqual(normalizeJudgement(null, "x"), { verdict: "almost", note: "", polished: "x" });
  });

  it("keeps only well-formed games from a fresh round", () => {
    const items = normalizeGenerated(
      {
        choose: [
          { context: "", prompt: "She was ___ to leave.", options: ["reluctant", "loath to", "keen", "eager"], why: "Reluctant fits the hesitation." },
          { context: "", prompt: "No blank here.", options: ["a", "b", "c"], why: "x" },
          { context: "A situation", prompt: "", options: ["one", "one", "two"], why: "dupes" },
          { context: "A situation", prompt: "", options: ["one", "two", "three"], why: "Fine." },
        ],
        elevate: [
          { context: "At work", plain: "It's fine.", models: ["It works well."] },
          { context: "", plain: "No context", models: ["x"] },
        ],
      },
      "verbs"
    );
    assert.deepEqual(
      items.map((i) => i.kind),
      ["choose", "choose", "elevate"]
    );
    assert.ok(items.every((i) => i.area === "verbs"));
    assert.deepEqual(normalizeGenerated({ choose: [] }, "nope" as never), []);
  });
});

describe("how the week went", () => {
  it("compares this week with the last, and counts the days", () => {
    const days = {
      [today]: { answered: 8, right: 7, close: 0 },
      [addDays(today, -2)]: { answered: 8, right: 5, close: 2 },
      [addDays(today, -8)]: { answered: 10, right: 5, close: 0 },
      [addDays(today, -20)]: { answered: 10, right: 0, close: 0 },
    };
    const w = weekSummary(days, today);
    assert.equal(w.answered, 16);
    assert.equal(w.daysPractised, 2);
    assert.equal(w.accuracy, 13 / 16);
    assert.equal(w.previousAccuracy, 0.5);
    assert.equal(weekSummary({}, today).accuracy, null);
  });
});
