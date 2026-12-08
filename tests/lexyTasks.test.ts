import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isBlockingLexyError, isSignInNeeded, LEXY_TASKS, LexyRequestError, SIGN_IN_NEEDED } from "../lib/lexyApi";
import { buildLexyTask, type BuiltLexyTask } from "../lib/lexyTasks";
import { LEXY_COACH_MODEL } from "../lib/model";

function built(task: string, input: unknown): BuiltLexyTask {
  const r = buildLexyTask(task, input);
  if ("error" in r) assert.fail(`expected ${task} to build, got: ${r.error}`);
  return r;
}

function refused(task: unknown, input: unknown): string {
  const r = buildLexyTask(task, input);
  assert.ok("error" in r, `expected ${String(task)} to be refused`);
  return r.error;
}

const lexicon = [
  { word: "affluence", rating: 9.9 },
  { word: "lightning", rating: 3.3 },
];

describe("Lexy's server-side tasks", () => {
  it("only runs tasks it knows", () => {
    assert.equal(refused("chat", { messages: [] }), "Unknown task.");
    assert.equal(refused(undefined, {}), "Unknown task.");
    refused("sharpen", "not an object");
  });

  it("builds every task with a fixed length and no sampling settings", () => {
    const inputs: Record<string, unknown> = {
      "taste-batch": { lexicon, threads: [], batch: 0 },
      "taste-fill": { lexicon, need: 3, have: ["lucid"] },
      "taste-replace": { lexicon, count: 1, keepOut: ["lucid"] },
      "metaphor-batch": { known: ["affluence"], exclude: [], batch: 3 },
      "metaphor-fill": { need: 2, have: [] },
      "scribble-rewrite": { text: "Woke early, felt foggy." },
      "scribble-ideas": { text: "Woke early, felt foggy." },
      handwriting: { image: "aGVsbG8=", mediaType: "image/png" },
      "name-feeling": { text: "I keep starting books and never finishing them." },
      sharpen: { line: "the orbs are not the best looking" },
      "phrase-ladder": { line: "I want Lexy to be a masterpiece.", target: "masterpiece" },
      "land-read": { who: "My boss", pours: ["I need him to see the scanner saves weeks."] },
      "land-rep": { who: "My boss", pours: ["The scanner saves weeks."], draft: "Can I show you something?" },
      "voice-fit": { look: ["wool", "tailored"], moment: "A meal you still remember.", draft: "Dal at my nani's. Too much salt.", traits: [] },
      "voice-name": { look: ["denim"], traits: [{ name: "Deadpan endings", detail: "x", seen: 2 }], pieces: ["One.", "Two."] },
      "voice-mirror": { draft: "Dal at my nani's. Too much salt. Nobody said a word." },
      "today-recall": { items: [{ word: "lucid", definition: "clear", rating: 9.1, sentence: "Her answer was lucid." }] },
      "word-game": { play: [{ word: "lucid", definition: "clear", part_of_speech: "adjective", rating: 9.1 }], others: ["brisk", "tepid"] },
    };
    for (const task of LEXY_TASKS) {
      const b = built(task, inputs[task]);
      assert.doesNotMatch(JSON.stringify(b), /"temperature"/, task);
      if (task.startsWith("land-") || task.startsWith("voice-")) {
        // Coaching someone's expression or voice gets the stronger model and room to think.
        assert.equal(b.model, LEXY_COACH_MODEL, task);
        assert.ok(b.maxTokens > 0 && b.maxTokens <= 8000, task);
      } else {
        assert.ok(b.maxTokens > 0 && b.maxTokens <= 4000, task);
        assert.doesNotMatch(JSON.stringify(b), /"model"/, task);
      }
    }
  });

  it("refuses batch numbers outside the grid", () => {
    refused("taste-batch", { lexicon, batch: 5 });
    refused("taste-batch", { lexicon, batch: 1.5 });
    refused("metaphor-batch", { batch: 4 });
    refused("taste-replace", { count: 9 });
    refused("taste-fill", { need: 0 });
  });

  it("keeps the lexicon's words out of the next grid", () => {
    const b = built("taste-batch", { lexicon, batch: 2 });
    assert.match(String(b.content), /do NOT suggest these again\): affluence, lightning/);
    assert.match(String(b.content), /affluence: 9.9\nlightning: 3.3/);
    assert.match(String(b.content), /Return ONLY batch C: exactly 5 NEW words/);
    assert.match(b.system ?? "", /EXACTLY 5 items/);
  });

  it("passes the latest rating along", () => {
    const b = built("taste-replace", { lexicon, count: 2, keepOut: ["Lucid"], lastRated: { word: "lucid", rating: 3.3 } });
    assert.match(String(b.content), /They just rated "lucid" at 3.3\/10/);
    assert.match(String(b.content), /do NOT suggest these\): affluence, lightning, lucid/);
    assert.match(String(b.content), /Return exactly 2 NEW words/);
  });

  it("tidies lexicon rows instead of trusting them", () => {
    const b = built("taste-batch", {
      lexicon: [{ word: "line\nbreak\u0007", rating: 42 }, { word: "", rating: 5 }, { word: "x", rating: "high" }],
      batch: 0,
    });
    assert.match(String(b.content), /line break: 10/);
    assert.doesNotMatch(String(b.content), /\u0007/);
  });

  it("refuses text that's empty or too long", () => {
    assert.match(refused("sharpen", { line: "   " }), /Write line first/);
    assert.match(refused("sharpen", { line: "x".repeat(1501) }), /longer than Lexy can take/);
    assert.match(refused("scribble-ideas", { text: "x".repeat(12_001) }), /longer than Lexy can take/);
    assert.match(refused("name-feeling", { text: 7 }), /Write feeling first/);
  });

  it("reads only real image types and base64", () => {
    assert.match(refused("handwriting", { image: "aGVsbG8=", mediaType: "application/pdf" }), /JPEG, PNG, GIF or WebP/);
    assert.match(refused("handwriting", { image: "<script>", mediaType: "image/png" }), /couldn't read that photo/);
    assert.match(refused("handwriting", { image: "A".repeat(4_200_004), mediaType: "image/jpeg" }), /too large/);
    const b = built("handwriting", { image: "aGVs\nbG8=", mediaType: "image/jpeg" });
    assert.equal(b.output, "text");
    assert.ok(Array.isArray(b.content));
  });

  it("keeps the sharpen prompt the same shape as before", () => {
    const b = built("sharpen", { line: "it was fine", tone: "Direct" });
    assert.equal(
      b.content,
      'Their line:\n"""it was fine"""\n\nWhat they really mean: (not given — infer it from the line)\n\nTone they want: Direct'
    );
  });
});

describe("Turn a phrase", () => {
  it("marks the tapped words in the line", () => {
    const b = built("phrase-ladder", { line: "I want Lexy to be a masterpiece.", target: "  masterpiece " });
    assert.equal(b.content, 'Their line:\n"""I want Lexy to be a masterpiece."""\n\nMarked: "masterpiece"');
    assert.match(b.system ?? "", /shakespearean/);
  });

  it("treats a short line with nothing tapped as the phrase itself", () => {
    const b = built("phrase-ladder", { line: "it is what it is" });
    assert.match(String(b.content), /the whole line is the phrase to change/);
  });

  it("refuses words that aren't in the line, or a long line with nothing tapped", () => {
    assert.match(refused("phrase-ladder", { line: "Time flies.", target: "masterpiece" }), /couldn't find those words/);
    assert.match(refused("phrase-ladder", { line: "word ".repeat(40) }), /Tap the word or phrase/);
    assert.match(refused("phrase-ladder", { line: "x".repeat(601), target: "x" }), /longer than Lexy can take/);
    assert.match(refused("phrase-ladder", { line: "a ".repeat(200), target: "a ".repeat(70) }), /shorter phrase/);
  });
});

describe("errors the browser shows", () => {
  it("recognises sign-in and daily-limit stops", () => {
    assert.ok(isSignInNeeded(SIGN_IN_NEEDED));
    assert.ok(!isSignInNeeded("Could not reach Claude — try again."));
    assert.ok(isBlockingLexyError(new LexyRequestError(SIGN_IN_NEEDED, 401, "signin")));
    assert.ok(isBlockingLexyError(new LexyRequestError("limit", 429, "quota")));
    assert.ok(!isBlockingLexyError(new LexyRequestError("busy", 429)));
    assert.ok(!isBlockingLexyError(new Error("x")));
  });
});
