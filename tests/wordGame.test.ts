import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { LexiconWord } from "../lib/types";
import {
  BLANK,
  blankOut,
  gameWords,
  lettersFor,
  normalizeGameSentences,
  optionsFor,
  pointsFor,
  readyTen,
  sentenceFor,
  spellable,
  starsFor,
  usesWord,
  writePoints,
  writeStars,
} from "../lib/wordGame";

const word = (w: string, rating: number, extra: Partial<LexiconWord> = {}): LexiconWord => ({
  word: w,
  pronunciation: "",
  part_of_speech: "adjective",
  definition: `${w} means something`,
  example: "",
  origin: "",
  rating,
  added: "2026-12-07",
  source: "deep_dive",
  ...extra,
});

describe("the words in play", () => {
  it("are every favourite, best-loved first, up to five", () => {
    const ten = [9.8, 9.1, 8.6, 8.2, 7.9, 7.8, 6, 5.5, 4, 2].map((r, i) => word(`w${i}`, r));
    assert.deepEqual(
      gameWords(ten).map((w) => w.rating),
      [9.8, 9.1, 8.6, 8.2, 7.9]
    );
  });

  it("make up three from the best kept words when few were loved, and leave out 'not for me'", () => {
    const ten = [8.1, 6.4, 5.2, 4.9, 3, 2, 1, 1.5, 4.2, 4.4].map((r, i) => word(`w${i}`, r));
    assert.deepEqual(
      gameWords(ten).map((w) => w.rating),
      [8.1, 6.4, 5.2]
    );
    assert.deepEqual(gameWords([word("meh", 3), word("nah", 2)]), []);
  });

  it("come from the first ten rated since the last game that are still kept", () => {
    const words = Object.fromEntries(["a", "b", "c"].map((k) => [k, word(k, 8)]));
    assert.deepEqual(
      readyTen(["a", "gone", "B", "c"], words).map((w) => w.word),
      ["a", "b", "c"]
    );
  });
});

describe("sentences with a gap", () => {
  it("blank the word only where it stands on its own, exactly once", () => {
    assert.equal(blankOut("Her answer was lucid and calm.", "lucid"), `Her answer was ${BLANK} and calm.`);
    assert.equal(blankOut("Lucid, at last.", "lucid"), `${BLANK}, at last.`);
    assert.equal(blankOut("She spoke lucidly.", "lucid"), null);
    assert.equal(blankOut("Lucid? Truly lucid.", "lucid"), null);
  });

  it("keep Lexy's sentences only when they have one gap and don't give the word away", () => {
    const out = normalizeGameSentences(
      {
        items: [
          { word: "Lucid", sentence: "After coffee her notes were finally ____ and easy to follow.", sentence2: "He wrote a lucid email." },
          { word: "brisk", sentence: "A ___ walk, brisk and cold.", sentence2: "Her ___ ___ reply." },
          { word: "stranger", sentence: "A ___ came by." },
        ],
      },
      ["lucid", "brisk"]
    );
    assert.deepEqual(out, {
      lucid: {
        sentence: `After coffee her notes were finally ${BLANK} and easy to follow.`,
        sentence2: `He wrote a ${BLANK} email.`,
      },
    });
    assert.deepEqual(normalizeGameSentences("nonsense", ["lucid"]), {});
  });

  it("fall back to the example they read, then to the meaning alone", () => {
    const w = word("lucid", 9, { example: "Her lucid answer settled it." });
    assert.equal(sentenceFor(w, 1, {}), `Her ${BLANK} answer settled it.`);
    assert.equal(sentenceFor(w, 2, { lucid: { sentence: `One ${BLANK}.` } }), `One ${BLANK}.`);
    assert.equal(sentenceFor(w, 2, { lucid: { sentence: `One ${BLANK}.`, sentence2: `Two ${BLANK}.` } }), `Two ${BLANK}.`);
    assert.equal(sentenceFor(word("brisk", 8), 1, {}), null);
  });
});

describe("the rounds", () => {
  it("offer the word and three of the rest of their ten, the same part of speech first", () => {
    const w = word("lucid", 9);
    const pool = [w, word("brisk", 6), word("tepid", 4), word("wander", 7, { part_of_speech: "verb" }), word("ardent", 8), word("wry", 5)];
    const opts = optionsFor(w, pool, 11);
    assert.equal(opts.length, 4);
    assert.ok(opts.includes("lucid"));
    assert.ok(!opts.includes("wander"));
    assert.deepEqual(optionsFor(w, pool, 11), opts);
  });

  it("spell plain words from their own letters", () => {
    assert.ok(spellable("lucid"));
    assert.ok(!spellable("au fait"));
    assert.ok(!spellable("well-read"));
    assert.deepEqual([...lettersFor("Lucid", 4)].sort(), ["c", "d", "i", "l", "u"]);
  });

  it("score first-time answers higher, more for a run, and stars for few slips", () => {
    assert.equal(pointsFor(true, 0), 10);
    assert.equal(pointsFor(true, 3), 16);
    assert.equal(pointsFor(true, 40), 20);
    assert.equal(pointsFor(false, 3), 4);
    assert.deepEqual([0, 1, 2, 5].map(starsFor), [3, 2, 1, 1]);
    assert.deepEqual([writePoints("fits"), writePoints("close"), writePoints("off"), writePoints(undefined)], [30, 15, 0, 10]);
    assert.deepEqual([writeStars(3, 3), writeStars(2, 3), writeStars(1, 3), writeStars(0, 0)], [3, 2, 1, 1]);
  });

  it("count a sentence Lexy couldn't read only if it uses the word, in a real sentence", () => {
    assert.ok(usesWord("Her answer was lucid and short.", "lucid"));
    assert.ok(usesWord("She explained it lucidly to all of us.", "lucid"));
    assert.ok(usesWord("The news assuaged my worry a little.", "assuage"));
    assert.ok(!usesWord("lucid", "lucid"));
    assert.ok(!usesWord("Her answer was clear and short.", "lucid"));
  });
});
