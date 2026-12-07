import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ORBS } from "../lib/orbs";
import {
  PLANETS,
  WEEK,
  lastNewMoon,
  moonLit,
  moonLitPath,
  moonPhase,
  moonPhaseName,
  nightOfMoon,
  planetById,
  planetOfOrb,
  planetsDay,
  rulerOf,
} from "../lib/planets";

describe("the planets of English", () => {
  it("are each the best at something, with a truth, a voice and three dares", () => {
    for (const p of PLANETS) {
      assert.ok(p.goat && p.truth && p.voice && p.power && p.title, p.id);
      assert.equal(p.dares.length, 3, p.id);
      assert.equal(new Set(p.dares).size, 3, `${p.id} dares differ`);
    }
  });

  it("give every page of Lexy a planet, and no page two", () => {
    for (const o of ORBS) {
      const owners = PLANETS.filter((p) => p.orbs.includes(o.id));
      assert.equal(owners.length, 1, o.id);
    }
    assert.equal(planetOfOrb("voice")?.id, "earth");
    assert.equal(planetOfOrb("scribble")?.id, "moon");
    assert.equal(planetOfOrb("articulate")?.id, "moon");
    assert.equal(planetOfOrb("land")?.id, "mars");
  });

  it("rule the days of the week as they do in Hindi and English", () => {
    assert.deepEqual(WEEK, ["sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn"]);
    for (const [i, id] of WEEK.entries()) assert.equal(planetById(id).day, i);
    // 9 December 2026 is a Wednesday: Budhvar, Mercury's day.
    assert.equal(rulerOf("2026-12-09").id, "mercury");
    assert.equal(rulerOf("2026-12-12").id, "saturn");
    assert.equal(rulerOf("2026-12-13").id, "sun");
  });

  it("leave Earth without a day, and Uranus and Neptune to be found later", () => {
    assert.equal(planetById("earth").day, null);
    assert.equal(planetById("uranus").seen, "later");
    assert.equal(planetById("neptune").seen, "later");
    assert.equal(planetById("earth").seen, "always");
  });

  it("name their days in a sentence", () => {
    assert.equal(planetsDay(planetById("mercury")), "Mercury's day");
    assert.equal(planetsDay(planetById("moon")), "the Moon's day");
  });
});

describe("the real Moon", () => {
  const at = (iso: string) => Date.parse(iso);

  it("is new on 9 December 2026 and full on 24 December 2026", () => {
    const newMoon = moonPhase(at("2026-12-09T12:00:00Z"));
    assert.ok(newMoon < 0.03 || newMoon > 0.97, `phase ${newMoon}`);
    const full = moonPhase(at("2026-12-24T12:00:00Z"));
    assert.ok(Math.abs(full - 0.5) < 0.04, `phase ${full}`);
    assert.equal(moonPhaseName(full), "Full moon");
  });

  it("counts the nights of each cycle from the last new moon", () => {
    const t = at("2026-12-12T12:00:00Z");
    assert.ok(nightOfMoon(t) >= 3 && nightOfMoon(t) <= 4);
    const start = lastNewMoon(t);
    assert.ok(Math.abs(start - at("2026-12-09T10:41:00Z")) < 86_400_000);
  });

  it("draws its lit part on the right while waxing and the left while waning", () => {
    assert.match(moonLitPath(0.2, 10), /^M0 -10A10 10 0 0 1 0 10/);
    assert.match(moonLitPath(0.8, 10), /^M0 -10A10 10 0 0 0 0 10/);
    assert.equal(moonLit(0), 0);
    assert.equal(moonLit(0.5), 1);
    assert.ok(Math.abs(moonLit(0.25) - 0.5) < 1e-9);
  });
});
