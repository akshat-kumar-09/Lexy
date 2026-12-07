import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addDays,
  constellations,
  dareLevel,
  dareToTell,
  dareWord,
  daysBetween,
  favouriteOfWeek,
  makeDare,
  markDone,
  milestoneAt,
  newDay,
  nextStep,
  normalizeDay,
  normalizeRecallCheck,
  pickRecall,
  ratingPace,
  ringOf,
  scheduleRecall,
  streakOf,
  weekOf,
  type TodayDay,
} from "../lib/today";
import type { LexiconWord } from "../lib/types";

const word = (w: string, rating: number, added = "2026-11-01"): LexiconWord => ({
  word: w,
  pronunciation: "",
  part_of_speech: "",
  definition: `${w} means something`,
  example: "",
  origin: "",
  rating,
  added,
  source: "deep_dive",
});

const star = (date: string, extra: Partial<TodayDay> = {}): TodayDay => ({
  ...newDay(date, []),
  done: ["dress", "recall", "planet", "dare", "close"],
  finishedAt: `${date}T21:00:00Z`,
  ...extra,
});

describe("dates", () => {
  it("add days across months and count between them", () => {
    assert.equal(addDays("2026-12-30", 3), "2027-01-02");
    assert.equal(daysBetween("2026-12-07", "2026-12-09"), 2);
    assert.equal(daysBetween("2026-12-09", "2026-12-07"), -2);
  });

  it("start each week on Monday and end it on the Sun's day", () => {
    assert.equal(weekOf("2026-12-07"), "2026-12-07");
    assert.equal(weekOf("2026-12-13"), "2026-12-07");
    assert.equal(weekOf("2026-12-14"), "2026-12-14");
  });
});

describe("a day's steps", () => {
  it("begin under the day's planet and fill the ring in order", () => {
    let d = newDay("2026-12-09", ["lucid"]);
    assert.equal(d.planet, "mercury");
    assert.equal(nextStep(d), "dress");
    d = markDone(d, "planet");
    d = markDone(d, "dress");
    assert.deepEqual(d.done, ["dress", "planet"]);
    assert.equal(ringOf(d), 0.4);
    assert.equal(nextStep(d), "recall");
    assert.equal(markDone(d, "dress"), d);
  });
});

describe("bringing words back", () => {
  const today = "2026-12-09";

  it("brings back the words they love most first, and none rated 'not for me' or kept today", () => {
    const words = [word("tepid", 4.2), word("lucid", 9.4), word("ardent", 7.1), word("brisk", 8.2), word("fresh", 9.9, today)];
    assert.deepEqual(pickRecall(words, {}, today), ["lucid", "brisk", "ardent"]);
  });

  it("waits for a word's day, and lets long-overdue words in sooner", () => {
    const words = [word("lucid", 9.4), word("ardent", 7.1), word("brisk", 8.2)];
    const memos = {
      lucid: { due: "2026-12-20", interval: 7, seen: 3 },
      ardent: { due: "2026-12-01", interval: 3, seen: 2 },
    };
    // Ardent is eight days overdue, so it comes before brisk, which they rated higher.
    const picked = pickRecall(words, memos, today, 2);
    assert.deepEqual(picked, ["ardent", "brisk"]);
    // With room to spare, the next one due fills in.
    assert.deepEqual(pickRecall(words, memos, today, 3), ["ardent", "brisk", "lucid"]);
  });

  it("brings loved words back sooner, and a word that didn't fit tomorrow", () => {
    assert.ok(ratingPace(9.5) < ratingPace(7.5));
    const first = scheduleRecall(undefined, 9.5, today, "fits");
    assert.deepEqual(first, { due: "2026-12-10", interval: 1, seen: 1 });
    const third = scheduleRecall({ due: today, interval: 3, seen: 2 }, 9.5, today, "fits");
    assert.equal(third.interval, 4);
    const liked = scheduleRecall({ due: today, interval: 3, seen: 2 }, 6, today, "fits");
    assert.equal(liked.interval, 10);
    assert.deepEqual(scheduleRecall({ due: today, interval: 14, seen: 4 }, 9, today, "off"), {
      due: "2026-12-10",
      interval: 1,
      seen: 0,
    });
    assert.equal(scheduleRecall({ due: today, interval: 3, seen: 2 }, 8, today, "close").seen, 2);
  });

  it("matches Lexy's notes back to their words and drops anything else", () => {
    const items = [
      { word: "lucid", sentence: "Her answer was lucid." },
      { word: "brisk", sentence: "A brisk walk." },
    ];
    const out = normalizeRecallCheck(
      { items: [{ word: "Lucid", verdict: "fits", note: "  Exactly right.  " }, { word: "other", verdict: "off", note: "x" }, { word: "brisk", verdict: "weird" }] },
      items
    );
    assert.equal(out[0].verdict, "fits");
    assert.equal(out[0].note, "Exactly right.");
    assert.equal(out[1].verdict, "close");
    assert.equal(normalizeRecallCheck("nonsense", items)[0].verdict, undefined);
  });
});

describe("dares", () => {
  it("grow with each one taken from the same planet", () => {
    const tuesdays = ["2026-12-01", "2026-12-08", "2026-12-15", "2026-12-22"];
    const days: TodayDay[] = tuesdays.map((d) => star(d, { dare: { ...makeDare("mars", 0), accepted: true } }));
    assert.equal(dareLevel(days, "mars", "2026-12-01"), 0);
    assert.equal(dareLevel(days, "mars", "2026-12-08"), 1);
    assert.equal(dareLevel(days, "mars", "2026-12-15"), 1);
    assert.equal(dareLevel(days, "mars", "2026-12-22"), 2);
    assert.equal(dareLevel(days, "mars", "2026-12-29"), 2);
    assert.equal(dareLevel(days, "venus", "2026-12-29"), 0);
    assert.notEqual(makeDare("mars", 0).text, makeDare("mars", 2).text);
  });

  it("take along a word they love that hasn't gone out lately", () => {
    const words = [word("lucid", 9.4), word("brisk", 8.2), word("ardent", 7.1)];
    assert.equal(dareWord(words, ["brisk", "ardent"], [], "2026-12-09")?.word, "brisk");
    const lately = [star("2026-12-05", { dare: { ...makeDare("mars", 0, "brisk"), accepted: true } })];
    assert.equal(dareWord(words, ["brisk", "ardent"], lately, "2026-12-09")?.word, "ardent");
    assert.equal(dareWord(words, [], lately, "2026-12-09")?.word, "lucid");
  });

  it("ask the next morning what happened, until they say", () => {
    const yesterday = star("2026-12-08", { dare: { ...makeDare("mars", 0), accepted: true } });
    assert.equal(dareToTell([yesterday], "2026-12-09")?.date, "2026-12-08");
    assert.equal(dareToTell([{ ...yesterday, didIt: true, story: "Said it." }], "2026-12-09"), null);
    assert.equal(dareToTell([{ ...yesterday, dare: { ...yesterday.dare!, accepted: false } }], "2026-12-09"), null);
    assert.equal(dareToTell([yesterday], "2026-12-20"), null);
  });
});

describe("progress", () => {
  it("counts a run of nights, forgiving one cloudy night a week", () => {
    const days = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08"].map((d) => star(d));
    // 4 December was missed: one cloudy night, forgiven.
    assert.deepEqual(streakOf(days, "2026-12-08"), { nights: 7, cloudy: 1 });
    // Today isn't missed until it's over.
    assert.deepEqual(streakOf(days, "2026-12-09"), { nights: 7, cloudy: 1 });
    // Missing 9 December too, within a week of 4 December, ends the older run: the run since
    // 5 December carries on, with 9 December as its cloudy night.
    assert.deepEqual(streakOf(days, "2026-12-10"), { nights: 4, cloudy: 1 });
    // Missing 10 December as well ends it.
    assert.deepEqual(streakOf(days, "2026-12-11"), { nights: 0, cloudy: 0 });
  });

  it("forgives a second cloudy night once a week has passed", () => {
    const dates = ["2026-12-01", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08", "2026-12-10"];
    assert.deepEqual(streakOf(dates.map((d) => star(d)), "2026-12-10"), { nights: 8, cloudy: 2 });
  });

  it("has nothing to count before the first star", () => {
    assert.deepEqual(streakOf([], "2026-12-09"), { nights: 0, cloudy: 0 });
    assert.deepEqual(streakOf([newDay("2026-12-09", [])], "2026-12-09"), { nights: 0, cloudy: 0 });
  });

  it("marks the milestones", () => {
    assert.equal(milestoneAt(7), 7);
    assert.equal(milestoneAt(30), 30);
    assert.equal(milestoneAt(8), null);
  });

  it("joins each week's stars into a constellation and finds its favourite word", () => {
    const days = [star("2026-12-07"), star("2026-12-09", { recall: [{ word: "lucid", sentence: "So lucid." }] }), star("2026-12-14")];
    const groups = constellations(days);
    assert.deepEqual(
      groups.map((g) => [g.week, g.stars.length]),
      [
        ["2026-12-07", 2],
        ["2026-12-14", 1],
      ]
    );
    const words = [word("lucid", 9.4), word("brisk", 9.8, "2026-12-08"), word("old", 9.9, "2026-10-01")];
    assert.equal(favouriteOfWeek("2026-12-07", days, words), "brisk");
    assert.equal(favouriteOfWeek("2026-11-30", days, words), null);
  });
});

describe("saved days", () => {
  it("come back sound, or not at all", () => {
    assert.equal(normalizeDay({ date: "yesterday" }), null);
    const d = normalizeDay({
      date: "2026-12-09",
      planet: "pluto",
      done: ["close", "dress", "fly"],
      recall: [{ word: " lucid ", sentence: "So lucid.", verdict: "fits" }, { sentence: "no word" }],
      dare: { planet: "mercury", level: 7, text: "Make someone laugh.", accepted: true },
      excitement: 14,
    });
    assert.ok(d);
    assert.equal(d.planet, "mercury");
    assert.deepEqual(d.done, ["dress", "close"]);
    assert.deepEqual(d.recall, [{ word: "lucid", sentence: "So lucid.", verdict: "fits" }]);
    assert.equal(d.dare?.level, 2);
    assert.equal(d.excitement, 10);
  });
});
