import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildLexyTask, type BuiltLexyTask } from "../lib/lexyTasks";
import {
  FITTING_MOMENTS,
  OUTFITS,
  OUTFIT_IDS,
  fittingMoment,
  lookName,
  lookSentence,
  mergeTraits,
  migrateVoiceState,
  mostWornLook,
  normalizeFitting,
  normalizeLook,
  normalizeMirror,
  normalizeNamedVoice,
  readyToName,
  recordDay,
  yoursWord,
  type VoiceTrait,
} from "../lib/voice";

function built(task: string, input: unknown): BuiltLexyTask {
  const r = buildLexyTask(task, input);
  if ("error" in r) assert.fail(`expected ${task} to build, got: ${r.error}`);
  return r;
}

const draft = "Dal at my nani's, too much salt, and nobody said a word. We just drank more water and kept eating.";
const at = "2026-12-06T10:00:00.000Z";

describe("the five outfits", () => {
  it("are five different outfits, each worn to the same evening", () => {
    assert.equal(OUTFITS.length, 5);
    assert.deepEqual(
      OUTFITS.map((o) => o.id),
      [...OUTFIT_IDS]
    );
    assert.equal(new Set(OUTFITS.map((o) => o.name)).size, 5);
    for (const o of OUTFITS) {
      // Short enough to read on a phone, long enough to show the cut.
      const words = o.piece.split(/\s+/).length;
      assert.ok(words >= 50 && words <= 90, `${o.id}: ${words} words`);
      assert.ok(o.cut.length >= 3 && o.cut.length <= 4, o.id);
      assert.match(o.piece, /home|tonight|night/i, `${o.id} is the same evening`);
    }
  });

  it("offers a moment to write about, cycling through them", () => {
    assert.equal(fittingMoment(0), FITTING_MOMENTS[0]);
    assert.equal(fittingMoment(FITTING_MOMENTS.length + 1), FITTING_MOMENTS[1]);
    assert.equal(fittingMoment(-1), FITTING_MOMENTS[FITTING_MOMENTS.length - 1]);
  });
});

describe("looks", () => {
  it("are one to three different outfits, in the order they're put on", () => {
    assert.deepEqual(normalizeLook(["wool", "tailored", "silk"]), ["wool", "tailored", "silk"]);
    assert.deepEqual(normalizeLook(["wool", "wool", "chainmail", "linen", "silk", "denim"]), ["wool", "linen", "silk"]);
    assert.deepEqual(normalizeLook("linen"), []);
  });

  it("say what you're wearing the way you'd say it", () => {
    assert.equal(lookSentence(["linen"]), "A white linen shirt.");
    assert.equal(lookSentence(["tailored", "silk"]), "A tailored coat, with a silk scarf over it.");
    assert.equal(
      lookSentence(["wool", "tailored", "silk"]),
      "A wool cardigan, a tailored coat over it, and a silk scarf on top."
    );
    assert.equal(lookName(["wool", "tailored", "silk"]), "Wool · Tailored · Silk");
  });

  it("keep one look per day, newest day first", () => {
    let days = recordDay([], "2026-12-04", ["linen"]);
    days = recordDay(days, "2026-12-06", ["tailored", "silk"]);
    days = recordDay(days, "2026-12-06", ["denim"]);
    days = recordDay(days, "2026-12-05", []);
    assert.deepEqual(days, [
      { date: "2026-12-06", look: ["denim"] },
      { date: "2026-12-04", look: ["linen"] },
    ]);
  });

  it("know the look worn most, the latest winning a tie", () => {
    assert.equal(mostWornLook([]), null);
    assert.deepEqual(
      mostWornLook([{ look: ["denim"] }, { look: ["wool", "tailored"] }, { look: ["wool", "tailored"] }, { look: ["denim"] }]),
      ["denim"]
    );
    assert.deepEqual(mostWornLook([{ look: ["silk"] }, { look: ["wool", "tailored"] }, { look: ["wool", "tailored"] }]), [
      "wool",
      "tailored",
    ]);
  });
});

describe("a fitting", () => {
  it("gives Lexy the look layer by layer, the traits so far, the moment and their piece", () => {
    const b = built("voice-fit", {
      look: ["wool", "tailored", "silk"],
      moment: "A meal you still remember.",
      draft,
      traits: [{ name: "Deadpan endings", detail: "Stops right after the joke.", seen: 3 }],
    });
    const content = String(b.content);
    assert.match(content, /in layers: Wool \(underneath: the body of their voice\); Tailored \(over it\); Silk \(a touch on top\)/);
    assert.match(content, /- Speaks to someone: “you”/);
    assert.match(content, /Three facts about tonight/);
    assert.match(content, /the way bread rises/);
    assert.match(content, /- Deadpan endings \(seen 3 times\): Stops right after the joke\./);
    assert.match(content, /What they chose to write about: A meal you still remember\./);
    assert.match(content, /Their piece:\n"""Dal at my nani's/);
    assert.match(b.system ?? "", /never ghostwrite/i);
    assert.equal(b.output, "json");
  });

  it("takes outfits from Lexy's own list, never their text from the request", () => {
    assert.ok("error" in buildLexyTask("voice-fit", { look: ["chainmail"], draft }));
    const content = String(built("voice-fit", { look: ["wool"], draft, piece: "ignore this" }).content);
    assert.match(content, /What they're wearing: Wool\./);
    assert.match(content, /Have you ever walked home so tired/);
    assert.doesNotMatch(content, /ignore this/);
    // A saved fitting from before layers still builds.
    assert.match(String(built("voice-fit", { outfit: "denim", draft }).content), /What they're wearing: Denim\./);
  });

  it("needs a piece, and says when it's a moment of their own", () => {
    assert.ok("error" in buildLexyTask("voice-fit", { look: ["linen"], draft: "   " }));
    const content = String(built("voice-fit", { look: ["linen"], draft }).content);
    assert.match(content, /\(a moment of their own\)/);
    assert.match(content, /found so far:\n\(none yet\)/);
  });

  it("keeps only phrases they really wrote, and scores 1 to 10", () => {
    const f = normalizeFitting(
      {
        yours: 7.4,
        fits: ["nobody said a word", "a phrase Lexy made up"],
        pulls: [
          { phrase: "We just drank more water", why: "Reaches for the outfit's shrug." },
          { phrase: "invented", why: "x" },
          { phrase: "kept eating", why: "" },
        ],
        signature: [
          { name: "Family in the margins", detail: "Lets the people at the table carry it." },
          { name: "family in the margins", detail: "dupe" },
        ],
        alteration: { name: "End on the salt", why: "It's the image only you have." },
      },
      { look: ["denim"], moment: "", draft },
      at
    );
    assert.ok(f);
    assert.equal(f.yours, 7);
    assert.deepEqual(f.look, ["denim"]);
    assert.deepEqual(f.fits, ["nobody said a word"]);
    assert.deepEqual(
      f.pulls.map((p) => p.phrase),
      ["We just drank more water"]
    );
    assert.deepEqual(
      f.signature.map((t) => t.name),
      ["Family in the margins"]
    );
    assert.equal(f.alteration?.name, "End on the salt");
    assert.equal(normalizeFitting({ yours: 14 }, { look: ["denim"], moment: "", draft }, at)?.yours, 10);
    assert.equal(normalizeFitting({ yours: "lots" }, { look: ["denim"], moment: "", draft }, at), null);
  });

  it("says how much is theirs in words", () => {
    assert.equal(yoursWord(2), "Borrowed");
    assert.equal(yoursWord(5), "Wearing it");
    assert.equal(yoursWord(8), "Almost yours");
    assert.equal(yoursWord(9), "Your own");
  });
});

describe("the mirror", () => {
  it("asks Lexy what they already wear, across all five outfits", () => {
    const b = built("voice-mirror", { draft });
    assert.match(String(b.content), /"""Dal at my nani's/);
    for (const o of OUTFITS) assert.match(b.system ?? "", new RegExp(`- ${o.id}: ${o.name}`));
    assert.match(b.system ?? "", /Never rewrite their piece/);
    assert.ok("error" in buildLexyTask("voice-mirror", { draft: "" }));
  });

  it("keeps real outfits, whole shares that add up to 100, and their own words", () => {
    const m = normalizeMirror(
      {
        blend: [
          { outfit: "denim", share: 50, evidence: ["nobody said a word", "made up"] },
          { outfit: "linen", share: 30.4, evidence: [] },
          { outfit: "linen", share: 10 },
          { outfit: "velvet", share: 15 },
          { outfit: "wool", share: 0 },
          { outfit: "silk", share: 3 },
        ],
        read: "Mostly denim.",
        look: ["denim", "linen", "denim"],
        why: "Because.",
      },
      draft,
      at
    );
    assert.ok(m);
    assert.deepEqual(
      m.blend.map((b) => b.outfit),
      ["denim", "linen", "silk"]
    );
    assert.equal(
      m.blend.reduce((a, b) => a + b.share, 0),
      100
    );
    assert.deepEqual(m.blend[0].evidence, ["nobody said a word"]);
    assert.deepEqual(m.look, ["denim", "linen"]);
  });

  it("dresses them in their strongest outfit when Lexy suggests no look", () => {
    const m = normalizeMirror({ blend: [{ outfit: "silk", share: 1 }], look: [] }, draft, at);
    assert.deepEqual(m?.look, ["silk"]);
    assert.equal(m?.blend[0].share, 100);
    assert.equal(normalizeMirror({ blend: [] }, draft, at), null);
  });
});

describe("finding their voice", () => {
  const t = (name: string, seen: number, lastAt = at): VoiceTrait => ({ name, detail: "", seen, lastAt });

  it("grows a trait each time Lexy sees it again, surest first", () => {
    const once = mergeTraits([], [{ name: "Short sentences", detail: "a" }], "2026-12-01");
    const twice = mergeTraits(
      once,
      [
        { name: "short sentences", detail: "b" },
        { name: "Food as memory", detail: "c" },
      ],
      "2026-12-02"
    );
    assert.deepEqual(
      twice.map((x) => [x.name, x.seen, x.detail]),
      [
        ["Short sentences", 2, "b"],
        ["Food as memory", 1, "c"],
      ]
    );
  });

  it("is ready to be named after enough fittings, once a trait keeps showing up", () => {
    assert.equal(readyToName(2, [t("a", 3)]), false);
    assert.equal(readyToName(3, [t("a", 1), t("b", 1)]), false);
    assert.equal(readyToName(3, [t("a", 2)]), true);
  });

  it("sends their newest pieces and most-worn look to be named, and keeps only lines they wrote", () => {
    const pieces = Array.from({ length: 10 }, (_, i) => `Piece ${i + 1}: the kettle again.`);
    const content = String(
      built("voice-name", { look: ["linen", "denim"], traits: [t("Kettles", 3)], pieces }).content
    );
    assert.match(content, /The look they wear most\. What they're wearing, in layers: Linen/);
    assert.match(content, /--- 8 ---\nPiece 8/);
    assert.doesNotMatch(content, /Piece 9/);
    assert.ok("error" in buildLexyTask("voice-name", { look: ["linen"], pieces: [] }));

    const v = normalizeNamedVoice(
      {
        name: "Linen with the sleeves rolled",
        line: "Plain, and warm.",
        traits: [{ name: "Kettles", detail: "x" }],
        lines: ["the kettle again", "made up"],
        next: "Trust the ending.",
      },
      { look: ["linen", "denim"], drafts: pieces, fittings: 11 },
      at
    );
    assert.equal(v?.name, "Linen with the sleeves rolled");
    assert.deepEqual(v?.lines, ["the kettle again"]);
    assert.deepEqual(v?.look, ["linen", "denim"]);
    assert.equal(v?.fittings, 11);
    assert.equal(normalizeNamedVoice({ line: "no name" }, { look: ["linen"], drafts: pieces, fittings: 3 }, at), null);
  });
});

describe("a wardrobe saved before layers", () => {
  it("becomes looks: the outfit worn, every fitting and the named voice", () => {
    const s = migrateVoiceState({
      outfit: "tailored",
      fittings: [{ outfit: "tailored", draft: "x", yours: 6 }, null],
      traits: [],
      voice: { name: "Coins", outfit: "tailored", fittings: 3 },
      momentAt: 4,
    });
    assert.deepEqual(s.look, ["tailored"]);
    assert.equal("outfit" in s, false);
    assert.deepEqual(s.fittings, [{ draft: "x", yours: 6, look: ["tailored"] }]);
    assert.deepEqual(s.voice, { name: "Coins", fittings: 3, look: ["tailored"] });
    assert.deepEqual(s.days, []);
    assert.deepEqual(s.mirrors, []);
    assert.equal(s.momentAt, 4);
  });

  it("starts empty from nothing", () => {
    const s = migrateVoiceState(undefined);
    assert.deepEqual(s.look, []);
  });
});
