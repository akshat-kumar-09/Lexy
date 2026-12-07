import type { Point } from "@/lib/orbs";

/**
 * The orrery behind Home: every planet revolves around the sun on one shared orbit, evenly
 * spaced, so they travel together and never meet. Around them, belts of tiny letters and rocks
 * drift at their own speeds — the inner belt faster, the outer slower, as Kepler had it.
 *
 * Time is the wall clock, so the sky keeps turning while you're away and is where it should be
 * when you come back.
 */

const TAU = Math.PI * 2;

/** Seconds for the planets to go once around the sun. */
export const ORBIT_PERIOD = 150;

/** The orrery's clock starts here, so angles stay small numbers. */
const EPOCH_MS = Date.UTC(2026, 0, 1);

/** Seconds on the orrery's clock. */
export function orreryTime(nowMs: number): number {
  return (nowMs - EPOCH_MS) / 1000;
}

/**
 * The room a body needs: everything within `rho` of a box that runs `hw` either side of its
 * centre, `up` above and `dn` below — a planet with its name hanging beneath it.
 */
export interface Footprint {
  hw: number;
  up: number;
  dn: number;
  rho: number;
}

/** How a planet's name is set beneath it. */
export interface NameStyle {
  size: number;
  maxW: number;
  lineSize: number;
  /** With room to spare, a planet's line sits under its name. */
  withLine: boolean;
  /** The power it's the best at, in small italics under its name. */
  power?: boolean;
}

export interface OrbitPlan {
  /** Centre of the orbit — a little above the sun, since every planet's name hangs below it. */
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  sun: Point;
  /** Where each planet starts, as a share of the way round — bigger planets get more room. */
  starts: number[];
  /** Length along the orbit at evenly spaced angles, as shares of the whole, from 0 to 1. */
  arc: number[];
  period: number;
  /** Bodies were drawn at this share of their full size so they'd fit. */
  scale: number;
  /** What each planet and the sun were given at that scale, and the most any planet needs. */
  rooms: Footprint[];
  planetRoom: Footprint;
  sunRoom: Footprint;
  /** True when no two bodies ever touch; false is a best effort on a very small screen. */
  clear: boolean;
}

export interface OrbitOptions {
  pad?: number;
  gap?: number;
  period?: number;
}

/** Where the first planet starts — slightly off vertical, so the ring never reads as a clock face. */
const HOME = -Math.PI / 2 - 0.35;
/** The orbit may be up to this much wider than tall, or taller than wide. */
const MAX_FLAT = 2.4;
const MAX_TALL = 1.8;
const MIN_SCALE = 0.45;
/** A generous average glyph width for the serif, as a share of its size. */
const CHAR_W = 0.56;

/** A long name, set in two balanced lines when room is short. */
export function labelLines(label: string, split: boolean): string[] {
  if (!split || label.length <= 10) return [label];
  let at = -1;
  let longest = Infinity;
  for (let i = 0; i < label.length; i++) {
    if (label[i] !== " ") continue;
    const len = Math.max(i, label.length - i - 1);
    if (len <= longest) {
      longest = len;
      at = i;
    }
  }
  return at < 0 ? [label] : [label.slice(0, at), label.slice(at + 1)];
}

/**
 * The Moon circles Earth on a flattened orbit, like the arm of an orrery, passing in front of
 * Earth and behind it: `d` from Earth's centre, `mr` its radius, and `flat` how far the orbit is
 * squashed top to bottom.
 */
export function moonOrbit(r: number): { d: number; mr: number; flat: number } {
  const mr = Math.max(7, r * 0.34);
  return { d: r + 5 + mr, mr, flat: 0.3 };
}

/** A planet of radius `r` with its name (and, when roomy, its line) hanging beneath it. */
export function planetFootprint(r: number, lines: string[], name: NameStyle, ringed: boolean, moon = false): Footprint {
  const nameW = Math.max(0, ...lines.map((l) => l.length * CHAR_W * name.size));
  const nameLines = Math.max(lines.length, nameW > name.maxW ? 2 : 1);
  const width = name.withLine ? name.maxW : Math.min(nameW, name.maxW);
  const labelH =
    nameLines * name.size * 1.15 + (name.power ? 2 + name.lineSize * 1.3 : 0) + (name.withLine ? 4 + 2 * name.lineSize * 1.35 : 0);
  const bottom = r + 6 + labelH;
  const half = width / 2 + 3;
  // The rounding reaches the label's corners from a box this far in.
  const slack = r / Math.SQRT2;
  const m = moon ? moonOrbit(r) : null;
  return {
    hw: Math.max(0, half - slack, ringed ? r * 0.62 + 2 : 0, m ? m.d + m.mr - r + 1 : 0),
    up: m ? Math.max(0, m.d * m.flat + m.mr - r + 1) : 0,
    dn: Math.max(0, bottom - slack),
    rho: r,
  };
}

/** The sun and its rays. */
export function sunFootprint(r: number): Footprint {
  return { hw: 0, up: 0, dn: 0, rho: r * 1.32 + 2 };
}

/** Clear space between two bodies — negative when they overlap. */
export function footprintGap(a: Point, fa: Footprint, b: Point, fb: Footprint): number {
  const dx = Math.max(0, Math.abs(b.x - a.x) - fa.hw - fb.hw);
  const aTop = a.y - fa.up;
  const aBottom = a.y + fa.dn;
  const bTop = b.y - fb.up;
  const bBottom = b.y + fb.dn;
  const dy = bTop > aBottom ? bTop - aBottom : aTop > bBottom ? aTop - bBottom : 0;
  return Math.hypot(dx, dy) - fa.rho - fb.rho;
}

function union(rooms: Footprint[]): Footprint {
  return rooms.reduce(
    (a, f) => ({ hw: Math.max(a.hw, f.hw), up: Math.max(a.up, f.up), dn: Math.max(a.dn, f.dn), rho: Math.max(a.rho, f.rho) }),
    { hw: 0, up: 0, dn: 0, rho: 0 }
  );
}

/** Samples round the orbit for measuring along it. */
const ARC_STEPS = 360;

/** Length along an ellipse from HOME at evenly spaced angles, as shares of the whole. */
function arcTable(rx: number, ry: number): number[] {
  const arc = [0];
  let total = 0;
  let prev = { x: rx * Math.cos(HOME), y: ry * Math.sin(HOME) };
  for (let k = 1; k <= ARC_STEPS; k++) {
    const a = HOME + (TAU * k) / ARC_STEPS;
    const p = { x: rx * Math.cos(a), y: ry * Math.sin(a) };
    total += Math.hypot(p.x - prev.x, p.y - prev.y);
    arc.push(total);
    prev = p;
  }
  return arc.map((d) => (total > 0 ? d / total : 0));
}

/** The point a share `u` of the way round the orbit, measured along it. */
function pointAt(plan: OrbitPlan, u: number): Point {
  const f = ((u % 1) + 1) % 1;
  const arc = plan.arc;
  let lo = 0;
  let hi = arc.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (arc[mid] <= f) lo = mid;
    else hi = mid;
  }
  const span = arc[hi] - arc[lo];
  const k = lo + (span > 0 ? (f - arc[lo]) / span : 0);
  const a = HOME + (TAU * k) / (arc.length - 1);
  return { x: plan.cx + plan.rx * Math.cos(a), y: plan.cy + plan.ry * Math.sin(a) };
}

/**
 * Where planet `i` is, `t` seconds into the orrery's clock. Every planet travels clockwise at
 * the same steady pace along the orbit, so the spacing between them never changes.
 */
export function orbitPoint(plan: OrbitPlan, i: number, t: number): Point {
  return pointAt(plan, plan.starts[i] + (plan.period > 0 ? t / plan.period : 0));
}

/** How much of the orbit a planet takes up, for sharing it out. */
function share(f: Footprint): number {
  return f.hw + f.rho + (f.up + f.dn) / 4;
}

/** Each planet's start: neighbours are spaced in proportion to their sizes. */
function startsFor(rooms: Footprint[]): number[] {
  const sizes = rooms.map(share);
  const total = 2 * sizes.reduce((a, b) => a + b, 0);
  const starts: number[] = [];
  let at = 0;
  for (let i = 0; i < sizes.length; i++) {
    starts.push(at);
    if (total > 0) at += (sizes[i] + sizes[(i + 1) % sizes.length]) / total;
  }
  return starts;
}

/** Whether every planet stays `gap` clear of the others and of the sun all the way round. */
function staysClear(plan: OrbitPlan, gap: number): boolean {
  const n = plan.starts.length;
  const steps = 720;
  // Bodies move this far between samples.
  const step = (Math.PI * (plan.rx + plan.ry) * 1.1) / steps;
  const need = gap + step;
  const pts: Point[] = new Array(n);
  for (let k = 0; k < steps; k++) {
    for (let i = 0; i < n; i++) pts[i] = pointAt(plan, plan.starts[i] + k / steps);
    for (let i = 0; i < n; i++) {
      if (footprintGap(plan.sun, plan.sunRoom, pts[i], plan.rooms[i]) < need) return false;
      for (let j = i + 1; j < n; j++) {
        if (footprintGap(pts[i], plan.rooms[i], pts[j], plan.rooms[j]) < need) return false;
      }
    }
  }
  return true;
}

/**
 * Bodies at `scale`: the biggest planets give way first, down to a common size, so a crowded
 * sky evens out before anything gets small. The sun gives way more gently.
 */
export function orreryRadius(r: number, isSun: boolean, short: number, scale: number): number {
  return isSun ? r * (0.55 + 0.45 * scale) : Math.min(r, short * 0.11 * scale);
}

/**
 * The widest orbit the field allows, with the sun at its heart. If the bodies can't stay apart,
 * they're drawn smaller (see orreryRadius) until they can.
 */
export function planOrbits(
  w: number,
  h: number,
  count: number,
  rooms: (scale: number) => { sun: Footprint; planets: Footprint[] },
  opts: OrbitOptions = {}
): OrbitPlan {
  const pad = opts.pad ?? 12;
  const gap = opts.gap ?? Math.min(14, Math.max(6, Math.min(w, h) * 0.022));
  const period = opts.period ?? ORBIT_PERIOD;
  const sun = { x: w / 2, y: h / 2 };

  const build = (scale: number): OrbitPlan => {
    const room = rooms(scale);
    const planets = room.planets.slice(0, count);
    const f = union(planets);
    const rxMax = w / 2 - pad - f.hw - f.rho;
    const ryMax = (h - f.up - f.dn) / 2 - pad - f.rho;
    const rx = Math.max(1, Math.min(rxMax, ryMax * MAX_FLAT));
    const ry = Math.max(1, Math.min(ryMax, rx * MAX_TALL));
    const plan: OrbitPlan = {
      cx: w / 2,
      cy: h / 2 - (f.dn - f.up) / 2,
      rx,
      ry,
      sun,
      starts: startsFor(planets),
      arc: arcTable(rx, ry),
      period,
      scale,
      rooms: planets,
      planetRoom: f,
      sunRoom: room.sun,
      clear: false,
    };
    plan.clear = rxMax >= 1 && ryMax >= 1 && staysClear(plan, gap);
    return plan;
  };

  const full = build(1);
  if (full.clear) return full;
  let best = build(MIN_SCALE);
  if (!best.clear) return best;
  let lo = MIN_SCALE;
  let hi = 1;
  for (let i = 0; i < 9; i++) {
    const mid = (lo + hi) / 2;
    const p = build(mid);
    if (p.clear) {
      best = p;
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return best;
}

/** Belts of letters and rocks around the sun, as shares of the planets' orbit. */
export interface Belts {
  inner: [number, number];
  outer: [number, number];
  dust: [number, number];
}

/** The inner belt fills the gap between the sun and the planets; the outer lies beyond them. */
export function beltsFor(plan: OrbitPlan): Belts {
  const f = plan.planetRoom;
  const short = Math.min(plan.rx, plan.ry);
  const from = (plan.sunRoom.rho + 6) / short;
  // How far a planet reaches back toward the sun across the orbit's short side.
  const back = plan.rx <= plan.ry ? f.hw + f.rho : f.dn + f.rho;
  const to = Math.max(from + 0.1, 1 - (back + 6) / short);
  return { inner: [from, to], outer: [1.2, 1.65], dust: [0.35, 2.4] };
}
