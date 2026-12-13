import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  MAX_QUERY,
  REVERSE_MAX_HITS,
  cleanQuery,
  guessMode,
  lookupTarget,
  meaningMatches,
  normalizeReverse,
  prefixMatches,
  wordHref,
} from "../lib/search";
import type { LexiconWord } from "../lib/types";

const kept = (word: string, definition: string, rating = 8): LexiconWord => ({
  word,
  pronunciation: "",
  part_of_speech: "",
  definition,
  example: "",
  origin: "",
  rating,
  added: "2026-12-01",
  source: "search",
});

describe("which way to search", () => {
  it("looks up a single word, whatever it is", () => {
    assert.equal(guessMode("reticent"), "word");
    assert.equal(guessMode("  Ephemeral "), "word");
    assert.equal(guessMode("like"), "word");
  });

  it("looks up a short fixed phrase", () => {
    assert.equal(guessMode("ad hoc"), "word");
    assert.equal(guessMode("faux pas"), "word");
  });

  it("finds words for anything that reads as a description", () => {
    assert.equal(guessMode("what's the word for someone who doesn't speak their thoughts and keep em locked"), "meaning");
    assert.equal(guessMode("someone who doesn't speak their thoughts and keeps them locked"), "meaning");
    assert.equal(guessMode("the warmth of sun on a cold day"), "meaning");
    assert.equal(guessMode("a word for fear of missing out"), "meaning");
    assert.equal(guessMode("quietly stubborn?"), "meaning");
  });

  it("starts with word when there's nothing yet", () => {
    assert.equal(guessMode(""), "word");
    assert.equal(guessMode("   "), "word");
  });
});

describe("the word to open", () => {
  it("drops quotes and end punctuation", () => {
    assert.equal(lookupTarget("“reticent.”"), "reticent");
    assert.equal(lookupTarget("'sonder'?"), "sonder");
  });

  it("refuses what can't be a headword", () => {
    assert.equal(lookupTarget("123"), null);
    assert.equal(lookupTarget("<script>"), null);
    assert.equal(lookupTarget("x".repeat(65)), null);
  });

  it("links to the word's own page", () => {
    assert.equal(wordHref("Reticent"), "/word/reticent");
    assert.equal(wordHref("ad hoc"), "/word/ad%20hoc");
  });

  it("tidies and caps what was typed", () => {
    assert.equal(cleanQuery("  a \n  quiet   word "), "a quiet word");
    assert.equal(cleanQuery("x".repeat(MAX_QUERY + 50)).length, MAX_QUERY);
    assert.equal(cleanQuery(42), "");
  });
});

describe("words for a meaning", () => {
  const raw = {
    words: [
      { word: "reticent", pronunciation: "/ˈrɛtɪs(ə)nt/", part_of_speech: "adjective", definition: "Not revealing one's thoughts or feelings readily.", fit: "The closest: holds back by nature." },
      { word: "Reticent", pronunciation: "", part_of_speech: "adjective", definition: "Again.", fit: "" },
      { word: "taciturn", pronunciation: "", part_of_speech: "adjective", definition: "Saying little; uncommunicative.", fit: "Few words, often gruffly." },
      { word: "<b>bad</b>", definition: "Not a word.", fit: "" },
      { word: "guarded", definition: "", fit: "No definition, so dropped." },
      "nonsense",
    ],
    note: "  Reticent is the usual word.  ",
  };

  it("keeps real words only, without repeats, best fit first", () => {
    const r = normalizeReverse(raw, "someone who keeps their thoughts to themselves");
    assert.deepEqual(
      r.hits.map((h) => h.word),
      ["reticent", "taciturn"]
    );
    assert.equal(r.hits[0].part_of_speech, "adjective");
    assert.equal(r.note, "Reticent is the usual word.");
    assert.equal(r.query, "someone who keeps their thoughts to themselves");
  });

  it("caps how many come back and survives a broken reply", () => {
    const many = { words: Array.from({ length: 20 }, (_, i) => ({ word: `word${"abcdefghijklmnopqrst"[i]}`, definition: "d", fit: "" })) };
    assert.equal(normalizeReverse(many, "q").hits.length, REVERSE_MAX_HITS);
    assert.deepEqual(normalizeReverse(null, "q"), { query: "q", hits: [] });
    assert.deepEqual(normalizeReverse({ words: "no" }, "q").hits, []);
  });
});

describe("your own words, matched as you type", () => {
  const words = [
    kept("reticent", "Not revealing one's thoughts or feelings readily."),
    kept("reticence", "The quality of keeping one's thoughts to oneself.", 9),
    kept("ebullient", "Cheerful and full of energy."),
    kept("taciturn", "Reserved and saying little in conversation."),
  ];

  it("offers kept words that start with what's typed", () => {
    assert.deepEqual(
      prefixMatches("ret", words).map((w) => w.word),
      ["reticent", "reticence"]
    );
    // The word itself is what's being looked up, so it isn't offered again.
    assert.deepEqual(
      prefixMatches("reticent", words).map((w) => w.word),
      []
    );
    assert.deepEqual(prefixMatches("", words), []);
  });

  it("finds kept words whose meaning shares the description's ideas", () => {
    const hits = meaningMatches("someone who doesn't reveal their thoughts", words).map((w) => w.word);
    assert.ok(hits.includes("reticent"), hits.join(","));
    assert.ok(!hits.includes("ebullient"));
    assert.deepEqual(meaningMatches("the of a", words), []);
  });
});
