import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { addDays, daysBetween, normalizeRecallCheck, pickRecall, ratingPace, scheduleRecall } from "../lib/recall";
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

describe("dates", () => {
  it("add days across months and count between them", () => {
    assert.equal(addDays("2026-12-30", 3), "2027-01-02");
    assert.equal(daysBetween("2026-12-07", "2026-12-09"), 2);
    assert.equal(daysBetween("2026-12-09", "2026-12-07"), -2);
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
