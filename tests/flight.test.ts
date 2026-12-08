import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FLIGHT, afterCut } from "../lib/flight";
import { PLANETS, planetById } from "../lib/planets";
import { shuffled } from "../lib/shuffle";
import { OUTFIT_IDS } from "../lib/voice";

describe("the first flight", () => {
  it("stops once at every planet you can see, Sun outwards, with Earth's Moon after Earth", () => {
    assert.deepEqual(
      FLIGHT.map((s) => s.planet),
      ["sun", "mercury", "venus", "earth", "moon", "mars", "jupiter", "saturn"]
    );
    const seen = PLANETS.filter((p) => p.seen === "always").map((p) => p.id);
    assert.deepEqual([...FLIGHT.map((s) => s.planet)].sort(), [...seen].sort());
    for (const s of FLIGHT) assert.ok(planetById(s.planet) && s.says && s.after, s.planet);
  });

  it("has one right answer to every pick, and a reply to every option", () => {
    for (const s of FLIGHT) {
      const c = s.challenge;
      if (c.kind !== "pick") continue;
      assert.equal(c.options.filter((o) => o.right).length, 1, s.planet);
      for (const o of c.options) assert.ok(o.text && o.reply, s.planet);
    }
  });

  it("lets Earth's answer be any of yours, each one an outfit", () => {
    const earth = FLIGHT.find((s) => s.planet === "earth")!.challenge;
    assert.equal(earth.kind, "voice");
    if (earth.kind !== "voice") return;
    for (const o of earth.options) assert.ok((OUTFIT_IDS as readonly string[]).includes(o.outfit));
  });

  it("orders Jupiter's words without repeats, and leaves Saturn's sentence whole once cut", () => {
    const jupiter = FLIGHT.find((s) => s.planet === "jupiter")!.challenge;
    assert.equal(jupiter.kind, "order");
    if (jupiter.kind === "order") assert.equal(new Set(jupiter.words).size, jupiter.words.length);
    const saturn = FLIGHT.find((s) => s.planet === "saturn")!.challenge;
    assert.equal(saturn.kind, "cut");
    if (saturn.kind === "cut") assert.equal(afterCut(saturn.tokens), "I think we should leave now.");
  });
});

describe("a fixed shuffle", () => {
  it("is the same for the same seed, and never the order it was given", () => {
    const words = ["tepid", "warm", "hot", "scorching"];
    assert.deepEqual(shuffled(words, 7), shuffled(words, 7));
    for (let seed = 0; seed < 200; seed++) assert.notDeepEqual(shuffled(words, seed), words);
    assert.deepEqual([...shuffled(words, 3)].sort(), [...words].sort());
  });
});
