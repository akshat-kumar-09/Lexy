import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ORBS, SUN, chartBodyRadii } from "../lib/orbs";
import {
  ORBIT_PERIOD,
  beltsFor,
  footprintGap,
  labelLines,
  orbitPoint,
  orreryRadius,
  planOrbits,
  planetFootprint,
  sunFootprint,
  type NameStyle,
  type OrbitPlan,
} from "../lib/orbits";

const COMPACT: NameStyle = { size: 13.5, maxW: 96, lineSize: 11, withLine: false };
const ROOMY: NameStyle = { size: 15, maxW: 150, lineSize: 11, withLine: true };
const WEIGHTS = [3.4, 1, 0.8, 1.2, 1.1, 0.9, 2.2, 1.4, 1.6];

/** Home's chart for a field, the way OrbHome builds it. */
function chart(w: number, h: number, name = COMPACT) {
  const sunAt = ORBS.findIndex((o) => o.id === SUN);
  const weights = ORBS.map((o, i) => (o.id === SUN ? 1.3 : WEIGHTS[i]));
  const bodies = chartBodyRadii(weights, w, h, sunAt);
  const planets = ORBS.map((o, i) => ({ o, i })).filter(({ o }) => o.id !== SUN);
  const lines = planets.map(({ o }) => labelLines(o.label, !name.withLine));
  const short = Math.min(w, h);
  const rooms = (s: number) => ({
    sun: sunFootprint(orreryRadius(bodies[sunAt], true, short, s)),
    planets: planets.map(({ o, i }, k) =>
      planetFootprint(orreryRadius(bodies[i], false, short, s), lines[k], name, o.id === "dive")
    ),
  });
  const plan = planOrbits(w, h, planets.length, rooms);
  return { plan, room: rooms(plan.scale) };
}

/** The tightest any two bodies come, and the nearest any comes to an edge, over a whole turn. */
function closest(plan: OrbitPlan, room: ReturnType<typeof chart>["room"], w: number, h: number) {
  let gap = Infinity;
  let edge = Infinity;
  for (let k = 0; k < 900; k++) {
    const t = (k / 900) * plan.period + 0.37;
    const pts = plan.starts.map((_, i) => orbitPoint(plan, i, t));
    pts.forEach((p, i) => {
      const f = room.planets[i];
      gap = Math.min(gap, footprintGap(plan.sun, room.sun, p, f));
      edge = Math.min(edge, p.x - f.hw - f.rho, w - (p.x + f.hw + f.rho), p.y - f.up - f.rho, h - (p.y + f.dn + f.rho));
      for (let j = i + 1; j < pts.length; j++) gap = Math.min(gap, footprintGap(p, f, pts[j], room.planets[j]));
    });
  }
  return { gap, edge };
}

describe("the orrery", () => {
  const fields: [number, number][] = [
    [375, 447],
    [375, 590],
    [390, 640],
    [430, 700],
    [768, 700],
    [1024, 600],
    [1440, 560],
  ];

  for (const [w, h] of fields) {
    it(`keeps every planet apart, off the sun and on screen all the way round, at ${w}×${h}`, () => {
      const { plan, room } = chart(w, h);
      assert.ok(plan.clear, "the planner found a clear orbit");
      const { gap, edge } = closest(plan, room, w, h);
      assert.ok(gap >= 5, `closest approach ${gap.toFixed(1)}px`);
      assert.ok(edge >= 11, `nearest edge ${edge.toFixed(1)}px`);
    });
  }

  it("on an ordinary phone, only the biggest planets give way", () => {
    for (const [w, h] of [
      [375, 590],
      [390, 640],
    ]) {
      const { plan, room } = chart(w, h);
      assert.ok(plan.scale >= 0.7, `scale ${plan.scale.toFixed(2)}`);
      // The smallest planet keeps its full size.
      const smallest = Math.min(...room.planets.map((f) => f.rho));
      const full = chartBodyRadii(ORBS.map((o, i) => (o.id === SUN ? 1.3 : WEIGHTS[i])), w, h, ORBS.findIndex((o) => o.id === SUN));
      assert.ok(Math.abs(smallest - Math.min(...full.filter((_, i) => ORBS[i].id !== SUN))) < 1e-9);
    }
  });

  it("does its best on the smallest phones, keeping planets apart from the sun", () => {
    const { plan, room } = chart(320, 400);
    assert.ok(plan.scale >= 0.45 && plan.scale < 1);
    assert.ok(Number.isFinite(plan.rx) && Number.isFinite(plan.ry) && plan.rx > 0 && plan.ry > 0);
    for (let k = 0; k < 200; k++) {
      const t = (k / 200) * plan.period;
      plan.starts.forEach((_, i) => {
        assert.ok(footprintGap(plan.sun, room.sun, orbitPoint(plan, i, t), room.planets[i]) > 0);
      });
    }
  });

  it("keeps the sun at the centre", () => {
    const { plan } = chart(390, 640);
    assert.deepEqual(plan.sun, { x: 195, y: 320 });
  });

  it("moves every planet, and brings each back after one period", () => {
    const { plan } = chart(390, 640);
    plan.starts.forEach((_, i) => {
      const a = orbitPoint(plan, i, 1000);
      const quarter = orbitPoint(plan, i, 1000 + ORBIT_PERIOD / 4);
      const round = orbitPoint(plan, i, 1000 + ORBIT_PERIOD);
      assert.ok(Math.hypot(quarter.x - a.x, quarter.y - a.y) > Math.min(plan.rx, plan.ry) / 2);
      assert.ok(Math.hypot(round.x - a.x, round.y - a.y) < 1e-6);
    });
  });

  it("keeps the planets in the same order around the sun", () => {
    const { plan } = chart(390, 640);
    const order = (t: number) =>
      plan.starts
        .map((_, i) => {
          const p = orbitPoint(plan, i, t);
          return { i, a: Math.atan2((p.y - plan.cy) / plan.ry, (p.x - plan.cx) / plan.rx) };
        })
        .sort((x, y) => x.a - y.a)
        .map((x) => x.i);
    const rotations = (xs: number[]) => xs.map((_, k) => [...xs.slice(k), ...xs.slice(0, k)].join(","));
    const start = rotations(order(0));
    for (const t of [13, 47.5, 99, 140]) assert.ok(start.includes(order(t).join(",")), `order kept at t=${t}`);
  });

  it("is the same sky every time for the same screen", () => {
    assert.deepEqual(chart(390, 640).plan, chart(390, 640).plan);
  });

  it("falls back to names alone when the lines beneath them won't fit", () => {
    // A tablet has room to be roomy; whatever it picks must still stay clear.
    const roomy = chart(768, 700, ROOMY);
    const compact = chart(768, 700);
    assert.ok(compact.plan.clear);
    if (roomy.plan.clear) {
      const { gap } = closest(roomy.plan, roomy.room, 768, 700);
      assert.ok(gap >= 5);
    }
  });

  it("puts the inner belt between the sun and the planets, and the outer one beyond them", () => {
    for (const [w, h] of [
      [390, 640],
      [1440, 560],
    ]) {
      const { plan } = chart(w, h);
      const belts = beltsFor(plan);
      const short = Math.min(plan.rx, plan.ry);
      assert.ok(belts.inner[0] * short >= plan.sunRoom.rho, "clear of the sun");
      assert.ok(belts.inner[1] > belts.inner[0] && belts.inner[1] < 1, "inside the planets");
      assert.ok(belts.outer[0] > 1, "outside the planets");
    }
  });
});

describe("planet names", () => {
  it("sets long names in two balanced lines on a phone", () => {
    assert.deepEqual(labelLines("Morning Scribble", true), ["Morning", "Scribble"]);
    assert.deepEqual(labelLines("Make it land", true), ["Make it", "land"]);
    assert.deepEqual(labelLines("Name a feeling", true), ["Name a", "feeling"]);
    assert.deepEqual(labelLines("Deep Dive", true), ["Deep Dive"]);
    assert.deepEqual(labelLines("Articulate", true), ["Articulate"]);
    assert.deepEqual(labelLines("Morning Scribble", false), ["Morning Scribble"]);
  });

  it("gives a planet room for its body and the name beneath it", () => {
    const r = 24;
    const f = planetFootprint(r, ["Morning", "Scribble"], COMPACT, false);
    const half = 8 * 0.56 * COMPACT.size * 0.5;
    const bottom = r + 6 + 2 * COMPACT.size * 1.15;
    // The planet's own edge and the label's far corner are both inside its room.
    const inside = (x: number, y: number) => {
      const dx = Math.max(0, Math.abs(x) - f.hw);
      const dy = y > f.dn ? y - f.dn : y < -f.up ? -f.up - y : 0;
      return Math.hypot(dx, dy) <= f.rho + 1e-9;
    };
    assert.ok(inside(r, 0) && inside(-r, 0) && inside(0, -r));
    assert.ok(inside(half, bottom) && inside(-half, bottom));
  });

  it("gives a ringed planet room for its ring", () => {
    const plain = planetFootprint(30, ["Sharpen"], COMPACT, false);
    const ringed = planetFootprint(30, ["Sharpen"], COMPACT, true);
    assert.ok(ringed.hw + ringed.rho >= 30 * 1.62);
    assert.ok(ringed.hw > plain.hw);
  });
});

describe("Home's solar system", () => {
  it("fits six planets, Earth's Moon and Saturn's rings, with each planet's power, on every screen", async () => {
    const { EARTH, HOME_ORBIT, RINGED } = await import("../lib/orbs");
    const { planetOfOrb } = await import("../lib/planets");
    const home = ORBS.filter((o) => o.id === SUN || HOME_ORBIT.includes(o.id));
    const sunAt = home.findIndex((o) => o.id === SUN);
    const name: NameStyle = { ...COMPACT, power: true };
    for (const [w, h] of [
      [375, 447],
      [390, 560],
      [430, 700],
      [1024, 600],
    ] as [number, number][]) {
      const bodies = chartBodyRadii(home.map((o) => (o.id === SUN ? 1.3 : 1.4)), w, h, sunAt);
      const planets = home.map((o, i) => ({ o, i })).filter(({ o }) => o.id !== SUN);
      const lines = planets.map(({ o }) => labelLines(planetOfOrb(o.id)!.name, true));
      const short = Math.min(w, h);
      const rooms = (s: number) => ({
        sun: sunFootprint(orreryRadius(bodies[sunAt], true, short, s)),
        planets: planets.map(({ o, i }, k) =>
          planetFootprint(orreryRadius(bodies[i], false, short, s), lines[k], name, o.id === RINGED, o.id === EARTH)
        ),
      });
      const plan = planOrbits(w, h, planets.length, rooms);
      assert.ok(plan.clear, `clear at ${w}×${h}`);
      assert.ok(plan.scale >= 0.7, `planets stay a good size at ${w}×${h} (scale ${plan.scale.toFixed(2)})`);
      const { gap, edge } = closest(plan, rooms(plan.scale), w, h);
      assert.ok(gap >= 5 && edge >= 11, `${w}×${h}: gap ${gap.toFixed(1)}, edge ${edge.toFixed(1)}`);
    }
  });

  it("gives Earth room for its Moon on either side", () => {
    const plain = planetFootprint(30, ["Earth"], COMPACT, false);
    const withMoon = planetFootprint(30, ["Earth"], COMPACT, false, true);
    assert.ok(withMoon.hw > plain.hw + 20);
    assert.ok(withMoon.up >= 0 && withMoon.dn === plain.dn);
  });
});
