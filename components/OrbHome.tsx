"use client";

import { NavAuthMobile } from "@/components/NavAuth";
import { DayStars, MoonGlyph, TodayChip } from "@/components/Sky";
import { openIntro } from "@/lib/introStorage";
import {
  EARTH,
  HOME_ORBIT,
  MOON,
  ORBS,
  RINGED,
  SUN,
  computeOrbs,
  localISODate,
  chartBodyRadii,
  constellationLines,
  hashString,
  orbBackground,
  skyWords,
  type OrbId,
  type OrbState,
  type Point,
} from "@/lib/orbs";
import {
  ORBIT_PERIOD,
  beltsFor,
  labelLines,
  moonOrbit,
  orbitPoint,
  orreryRadius,
  orreryTime,
  planOrbits,
  planetFootprint,
  sunFootprint,
  type Belts,
  type NameStyle,
  type OrbitPlan,
} from "@/lib/orbits";
import { moonPhase, moonPhaseName, planetOfOrb, type Planet } from "@/lib/planets";
import { dismissSetupHint, isSetupHintDismissed } from "@/lib/setupStorage";
import { FLOWN_EVENT, hasFlown, openFlight } from "@/lib/flight";
import { useLexicon, useOrbUsage, useTasteGridBatch } from "@/lib/store";
import { useToday } from "@/lib/todayStore";
import type { LexiconWord } from "@/lib/types";
import { motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

type PlacedOrb = OrbState & {
  r: number;
  /** Its place on the orbit, or -1 for the sun. */
  slot: number;
  /** Its name, line by line. */
  lines: string[];
};
type Bloom = PlacedOrb & { vx: number; vy: number };

const TAU = Math.PI * 2;

/** Gold ink for the chart's lines, stars and lettering. */
const INK = "#A8875C";
/** Umber for the little rocks between the letters. */
const ROCK = "#7A6448";

/** The sun is never drawn smaller than this share — it's what everything circles. */
const SUN_MIN_WEIGHT = 1.3;

/** Each body's size the last time Home was on screen — coming back, it swells or shrinks from there. */
const lastSize: Partial<Record<OrbId, number>> = {};

/** Ticks every few minutes so morning/evening logic keeps up with an open tab. */
function useClock(intervalMs = 5 * 60_000) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

/** An element's size, and where it sits inside its positioned parent. */
function useElementSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState<{ w: number; h: number; x: number; y: number } | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const x = el.offsetLeft;
      const y = el.offsetTop;
      setSize((s) =>
        s && Math.abs(s.w - width) < 1 && Math.abs(s.h - height) < 1 && s.x === x && s.y === y
          ? s
          : { w: width, h: height, x, y }
      );
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

/** Calls `frame` with the time, about `fps` times a second, while `active`. */
function useFrameLoop(active: boolean, fps: number, frame: (nowMs: number) => void) {
  const latest = useRef(frame);
  useLayoutEffect(() => {
    latest.current = frame;
  });
  useEffect(() => {
    if (!active) return;
    let id = 0;
    let last = -Infinity;
    const every = 1000 / fps - 4;
    const loop = (ts: number) => {
      id = requestAnimationFrame(loop);
      if (ts - last < every) return;
      last = ts;
      latest.current(Date.now());
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [active, fps]);
}

/** How a planet's name is set beneath it. */
function nameStyle(roomy: boolean): NameStyle {
  return { size: roomy ? 15 : 13.5, maxW: roomy ? 150 : 96, lineSize: 11, withLine: roomy, power: true };
}

/**
 * Every body's size and place on the orbit. With room to spare each planet carries its line
 * beneath its name — unless that would crowd the orbit, when the names stand alone.
 */
function chartLayout(orbs: OrbState[], w: number, h: number, ringed: OrbId) {
  const sunAt = orbs.findIndex((o) => o.id === SUN);
  const full = chartBodyRadii(
    orbs.map((o) => (o.id === SUN ? Math.max(SUN_MIN_WEIGHT, o.weight) : o.weight)),
    w,
    h,
    sunAt
  );
  const short = Math.min(w, h);
  const radius = (i: number, scale: number) => orreryRadius(full[i], i === sunAt, short, scale);
  const planets = orbs.map((o, i) => ({ o, i })).filter(({ o }) => o.id !== SUN);
  const plan = (roomy: boolean) => {
    const name = nameStyle(roomy);
    const lines = planets.map(({ o }) => labelLines(homeName(o.id), !roomy));
    return planOrbits(w, h, planets.length, (scale) => ({
      sun: sunFootprint(radius(sunAt, scale)),
      planets: planets.map(({ o, i }, k) =>
        planetFootprint(radius(i, scale), lines[k], name, o.id === ringed, o.id === EARTH)
      ),
    }));
  };
  let roomy = short >= 600;
  let chosen = plan(roomy);
  if (roomy && (!chosen.clear || chosen.scale < 0.8)) {
    const compact = plan(false);
    if (compact.clear && compact.scale > chosen.scale) {
      chosen = compact;
      roomy = false;
    }
  }
  const placed: PlacedOrb[] = orbs.map((o, i) => ({
    ...o,
    r: radius(i, chosen.scale),
    slot: planets.findIndex((p) => p.i === i),
    lines: labelLines(homeName(o.id), !roomy),
  }));
  return { plan: chosen, roomy, placed, belts: beltsFor(chosen) };
}

/** On Home a planet goes by its planet's name; the sun keeps the name of your words. */
function homeName(id: OrbId): string {
  return id === SUN ? orbLabel(id) : (planetOfOrb(id)?.name ?? orbLabel(id));
}

function orbLabel(id: OrbId): string {
  return ORBS.find((o) => o.id === id)?.label ?? id;
}

/** Seconds for the Moon to go once round Earth. */
const MOON_PERIOD = 40;

function mix(a: Point, b: Point, k: number): Point {
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
}

/** Each planet is lit from the sun: the highlight leans toward it, the far side falls into shadow. */
function lightFrom(el: HTMLElement, p: Point, sun: Point) {
  const a = Math.atan2(sun.y - p.y, sun.x - p.x);
  el.style.setProperty("--lx", `${(50 + Math.cos(a) * 22).toFixed(1)}%`);
  el.style.setProperty("--ly", `${(50 + Math.sin(a) * 22).toFixed(1)}%`);
  const away = ((Math.atan2(-Math.sin(a), -Math.cos(a)) * 180) / Math.PI + 90 + 360) % 360;
  el.style.setProperty("--away", `${away.toFixed(1)}deg`);
}

/**
 * Home: Lexy's universe, drawn like an old celestial chart on parchment. Your own words are
 * the sun at the centre; every way of growing your language is a planet revolving around it,
 * sized by how you use it (see lib/orbs.ts), with a moon for each word you've kept there.
 * Belts of letters drift between and beyond them, and your kept words are the stars, joined
 * into constellations. Tapping a planet lands you on it.
 */
export function OrbHome() {
  const words = useLexicon((s) => s.words);
  const metaphorHistory = useLexicon((s) => s.metaphor_history);
  const scribbles = useLexicon((s) => s.scribble_rewrites);
  const visits = useOrbUsage((s) => s.visits);
  const grid = useTasteGridBatch((s) => s.tasteGridBatch);
  const todayDays = useToday((s) => s.days);
  const weekNames = useToday((s) => s.names);
  const now = useClock();
  const today = now == null ? null : localISODate(now);
  const [rootRef, rootSize] = useElementSize<HTMLDivElement>();
  const [fieldRef, size] = useElementSize<HTMLDivElement>();
  const router = useRouter();
  const still = useReducedMotion() ?? false;
  const [bloom, setBloom] = useState<Bloom | null>(null);
  const [showTour, setShowTour] = useState(false);
  const [flown, setFlown] = useState(true);
  useEffect(() => {
    setFlown(hasFlown());
    const landed = () => setFlown(true);
    window.addEventListener(FLOWN_EVENT, landed);
    return () => window.removeEventListener(FLOWN_EVENT, landed);
  }, []);

  useEffect(() => {
    setShowTour(!isSetupHintDismissed());
    for (const o of ORBS) router.prefetch(o.href.split("#")[0]);
  }, [router]);

  const orbs = useMemo(
    () =>
      now == null
        ? null
        : computeOrbs({
            now,
            lexicon: { words, metaphor_history: metaphorHistory, scribble_rewrites: scribbles },
            visits,
            gridWords: grid.map((g) => g.word),
          }),
    [now, words, metaphorHistory, scribbles, visits, grid]
  );

  /** Saturn wears its rings. */
  const ringed = RINGED;
  /** The planets on the orbit, and the sun. The Moon circles Earth; Scribble lives on the Moon's page. */
  const homeOrbs = useMemo(() => orbs?.filter((o) => o.id === SUN || HOME_ORBIT.includes(o.id)) ?? null, [orbs]);
  const moonState = useMemo(() => orbs?.find((o) => o.id === MOON) ?? null, [orbs]);
  const phase = now == null ? 0 : moonPhase(now);

  const layout = useMemo(
    () => (!homeOrbs || !size || size.w < 80 || size.h < 80 ? null : chartLayout(homeOrbs, size.w, size.h, ringed)),
    [homeOrbs, size, ringed]
  );

  useEffect(() => {
    if (layout) for (const p of layout.placed) lastSize[p.id] = p.r;
  }, [layout]);

  // ── The orrery: one loop moves every planet along the orbit ──
  const bodies = useRef(new Map<OrbId, HTMLDivElement>());
  const live = useRef(new Map<OrbId, Point>());
  /** The plan the planets are on — and, for a moment after it changes, the one they're leaving. */
  const flight = useRef<{ plan: OrbitPlan; from: OrbitPlan | null; since: number } | null>(null);
  const litAt = useRef(0);

  const register = useCallback((id: OrbId, el: HTMLDivElement | null) => {
    if (el) bodies.current.set(id, el);
    else bodies.current.delete(id);
  }, []);
  const moonEl = useRef<HTMLDivElement | null>(null);
  const registerMoon = useCallback((el: HTMLDivElement | null) => {
    moonEl.current = el;
  }, []);

  function place(nowMs: number) {
    const f = flight.current;
    if (!f || !layout) return;
    const t = still ? 0 : orreryTime(nowMs);
    const k = f.from ? Math.min(1, (nowMs - f.since) / 900) : 1;
    const ease = 1 - Math.pow(1 - k, 3);
    const from = k < 1 ? f.from : null;
    if (k >= 1) f.from = null;
    // Light swings slowly as a planet travels, so it needn't be redrawn every frame.
    const relight = nowMs - litAt.current >= 180;
    if (relight) litAt.current = nowMs;
    const sun = from ? mix(from.sun, f.plan.sun, ease) : f.plan.sun;
    for (const o of layout.placed) {
      let p = sun;
      if (o.slot >= 0) {
        const to = orbitPoint(f.plan, o.slot, t);
        p = from && o.slot < from.starts.length ? mix(orbitPoint(from, o.slot, t), to, ease) : to;
      }
      live.current.set(o.id, p);
      const el = bodies.current.get(o.id);
      if (!el) continue;
      el.style.transform = `translate3d(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px, 0)`;
      if (o.slot >= 0 && (relight || !el.dataset.lit)) {
        el.dataset.lit = "1";
        lightFrom(el, p, sun);
      }
      if (o.id === EARTH && moonEl.current) {
        // The Moon swings round Earth like an orrery's arm: in front below, behind above.
        const m = moonOrbit(o.r);
        const th = (t / MOON_PERIOD) * Math.PI * 2;
        const mx = Math.cos(th) * m.d;
        const my = Math.sin(th) * m.d * m.flat;
        moonEl.current.style.transform = `translate3d(${(o.r + mx).toFixed(2)}px, ${(o.r + my).toFixed(2)}px, 0)`;
        moonEl.current.style.zIndex = Math.sin(th) >= 0 ? "3" : "0";
      }
    }
  }

  // Put every body in place before the first paint, and glide to a new orbit when it changes.
  useLayoutEffect(() => {
    if (!layout) return;
    const prev = flight.current;
    flight.current = { plan: layout.plan, from: prev && prev.plan !== layout.plan ? prev.plan : null, since: Date.now() };
    place(Date.now());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, still]);

  useFrameLoop(Boolean(layout) && !still, 30, place);

  const asteroidSky = useMemo<AsteroidSky | null>(
    () =>
      layout && size
        ? {
            cx: size.x + layout.plan.sun.x,
            cy: size.y + layout.plan.sun.y,
            rx: layout.plan.rx,
            ry: layout.plan.ry,
            belts: layout.belts,
          }
        : null,
    [layout, size]
  );

  const sky = useMemo(() => skyWords(words), [words]);
  const favourites = useMemo(
    () =>
      Object.values(words)
        .sort((a, b) => b.rating - a.rating)
        .slice(0, 6)
        .map((w) => w.word),
    [words]
  );
  const earlyDays = (orbs?.reduce((a, o) => a + o.usage, 0) ?? 0) < 8;

  function open(orb: PlacedOrb, e: React.MouseEvent<HTMLAnchorElement>) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (bloom) return;
    const rect = fieldRef.current?.getBoundingClientRect();
    const at = live.current.get(orb.id);
    if (still || !rect || !at) {
      router.push(orb.def.href);
      return;
    }
    // Bloom from where the planet is right now, on its way round.
    setBloom({ ...orb, vx: rect.left + at.x, vy: rect.top + at.y });
  }

  return (
    <div
      ref={rootRef}
      className="relative flex min-h-[100dvh] flex-col overflow-hidden text-[#1C1917]"
      style={{ background: "radial-gradient(120% 90% at 50% 40%, #FFFDF9 0%, #FBF7EF 52%, #F1E8D8 100%)" }}
      data-no-deep-dive
    >
      <div aria-hidden className="lexy-paper pointer-events-none absolute inset-0 opacity-[0.06] mix-blend-multiply" />
      {rootSize && <StarChart words={sky} lexicon={words} w={rootSize.w} h={rootSize.h} />}
      {rootSize && <Asteroids w={rootSize.w} h={rootSize.h} sky={asteroidSky} still={still} />}
      <ChartFrame />

      <header className="relative z-10 flex items-start justify-between gap-4 px-6 pt-[calc(1.1rem+env(safe-area-inset-top))] sm:px-9 sm:pt-8">
        <div>
          <h1 className="font-serif text-[1.6rem] font-bold tracking-tight text-[#1C1917]">Lexy</h1>
          <p className="mt-0.5 font-serif text-[13px] italic text-[#8B7355]">your wardrobe for words</p>
        </div>
        <div className="flex items-center gap-1 sm:gap-2">
          <NavAuthMobile />
          <Link
            href="/settings"
            className="flex min-h-11 items-center px-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8B7355] hover:text-[#1C1917]"
          >
            Settings
          </Link>
        </div>
      </header>

      <nav ref={fieldRef} aria-label="Lexy's planets — ways to grow your language" className="relative z-10 min-h-[24rem] flex-1">
        {layout && size && <Orbits plan={layout.plan} belts={layout.belts} w={size.w} h={size.h} />}
        {size && today && <DayStars days={todayDays} names={weekNames} w={size.w} h={size.h} today={today} />}
        {layout?.placed.map((o, i) => (
          <Planet
            key={o.id}
            orb={o}
            index={i}
            isSun={o.id === SUN}
            roomy={layout.roomy}
            ringed={o.id === ringed}
            planet={o.id === SUN ? null : planetOfOrb(o.id)}
            moon={
              o.id === EARTH && moonState
                ? { phase, line: moonState.line, href: moonState.def.href, register: registerMoon }
                : undefined
            }
            favourites={o.id === SUN ? favourites : undefined}
            hidden={bloom?.id === o.id}
            onOpen={open}
            register={register}
          />
        ))}
      </nav>

      <footer className="relative z-10 space-y-2 px-6 pb-[calc(4.75rem+env(safe-area-inset-bottom))] pt-2 text-center sm:pb-9">
        {today && <TodayChip days={todayDays} date={today} />}
        {!flown && (
          <button
            type="button"
            onClick={() => openFlight()}
            className="mx-auto flex min-h-11 items-center gap-2 rounded-full border border-[#C9A86A]/60 bg-[#FFFDF8]/90 px-4 text-[13px] font-semibold text-[#5E4626] shadow-[0_4px_16px_rgba(168,135,92,0.18)] active:scale-[0.98]"
          >
            <span aria-hidden className="text-[#B88A5E]">✦</span> Your first flight: wake the planets
          </button>
        )}
        {earlyDays && flown && (
          <p className="text-[11px] text-[#B0A898]">Each planet is the best at one power of language. Tap one to land on it.</p>
        )}
        {showTour && (
          <p className="text-[11px] text-[#B0A898]">
            New here?{" "}
            <button type="button" onClick={() => openIntro()} className="font-semibold text-[#8B7355] hover:underline">
              Take the tour
            </button>
            {" · "}
            <button
              type="button"
              onClick={() => {
                dismissSetupHint();
                setShowTour(false);
              }}
              className="hover:underline"
            >
              Hide
            </button>
          </p>
        )}
      </footer>

      {bloom && <BloomOverlay bloom={bloom} onDone={() => router.push(bloom.def.href)} />}
    </div>
  );
}

/** A plate border in two hairlines, the way old star charts were printed. */
function ChartFrame() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <span className="absolute inset-[9px] rounded-[3px] border" style={{ borderColor: `${INK}55` }} />
      <span className="absolute inset-[13px] rounded-[2px] border" style={{ borderColor: `${INK}26` }} />
    </div>
  );
}

/** The planets' dotted orbit, faint guides through the belts, and the chart's two axes. */
function Orbits({ plan, belts, w, h }: { plan: OrbitPlan; belts: Belts; w: number; h: number }) {
  const glide = { type: "spring", stiffness: 60, damping: 16 } as const;
  const guide = ([a, b]: [number, number]) => {
    const k = (a + b) / 2;
    return { cx: plan.sun.x, cy: plan.sun.y, rx: plan.rx * k, ry: plan.ry * k };
  };
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 overflow-visible" width={w} height={h}>
      <g stroke={INK} fill="none" strokeLinecap="round">
        <line x1={-40} x2={w + 40} y1={plan.sun.y} y2={plan.sun.y} strokeWidth={0.6} strokeOpacity={0.16} strokeDasharray="1 7" />
        <line x1={plan.sun.x} x2={plan.sun.x} y1={-200} y2={h + 200} strokeWidth={0.6} strokeOpacity={0.16} strokeDasharray="1 7" />
        <motion.ellipse
          initial={false}
          animate={guide(belts.inner)}
          transition={glide}
          strokeWidth={0.6}
          strokeOpacity={0.14}
          strokeDasharray="1 5"
        />
        <motion.ellipse
          initial={false}
          animate={guide(belts.outer)}
          transition={glide}
          strokeWidth={0.6}
          strokeOpacity={0.1}
          strokeDasharray="1 5"
        />
        <motion.ellipse
          className="lexy-orbit"
          initial={false}
          animate={{ cx: plan.cx, cy: plan.cy, rx: plan.rx, ry: plan.ry }}
          transition={glide}
          strokeWidth={0.9}
          strokeOpacity={0.4}
          strokeDasharray="1.5 6.5"
          style={{ animationDuration: "120s" }}
        />
      </g>
    </svg>
  );
}

// ── The language universe: letters and rocks adrift ───────────

interface AsteroidSky {
  /** The sun, in the page's coordinates. */
  cx: number;
  cy: number;
  /** The planets' orbit, which the belts are measured against. */
  rx: number;
  ry: number;
  belts: Belts;
}

/** Letters, sounds, marks and a few of the world's scripts — the stuff language is made of. */
const GLYPHS = [
  "a", "e", "s", "r", "t", "g", "y", "k", "w", "q", "A", "R", "Q", "M",
  "ə", "ʃ", "θ", "ʒ", "ŋ", "æ", "ð", "ɛ",
  "&", "¶", "§", "?", ";", "…", "‽", "!", "“", "”", "†", "*",
  "अ", "Ω", "λ", "ж", "あ", "ש", "ع", "字", "ξ", "ß", "ñ", "é",
];

interface Asteroid {
  /** 0: the inner belt, 1: the outer belt, 2: dust scattered across the sky. */
  belt: 0 | 1 | 2;
  /** Where in its belt, from the inner edge (0) to the outer (1). */
  u: number;
  th0: number;
  /** Radians a second — inner ones faster, as Kepler had it. */
  omega: number;
  jx: number;
  jy: number;
  spin0: number;
  spin: number;
  alpha: number;
  ch: string | null;
  /** Font size for a letter, radius for a rock. */
  size: number;
  pts: number[] | null;
}

/** A small seeded random source, so the universe is the same one every visit. */
function seeded(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rockShape(rnd: () => number, r: number): number[] {
  const n = 5 + Math.floor(rnd() * 3);
  const pts: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + (rnd() - 0.5) * 0.6;
    const d = r * (0.65 + rnd() * 0.5);
    pts.push(Math.cos(a) * d, Math.sin(a) * d);
  }
  return pts;
}

function makeAsteroids(area: number): Asteroid[] {
  const rnd = seeded(0x1e5e);
  const more = Math.min(2, Math.max(1, Math.sqrt(area / (390 * 844))));
  const counts = [Math.round(46 * more), Math.round(88 * more), Math.round(26 * more)];
  const list: Asteroid[] = [];
  counts.forEach((n, belt) => {
    for (let i = 0; i < n; i++) {
      const dust = belt === 2;
      const u = dust ? rnd() : (rnd() + rnd()) / 2;
      const letter = rnd() < (dust ? 0.8 : 0.5);
      const nominal = belt === 0 ? 0.6 : belt === 1 ? 1.42 : 0.35 + u * 2.05;
      const size = letter ? [8, 9.5, 11, 13][Math.floor(rnd() * 4)] : 0.8 + rnd() * 1.9;
      list.push({
        belt: belt as 0 | 1 | 2,
        u,
        th0: rnd() * TAU,
        omega: (TAU / ORBIT_PERIOD) * Math.pow(nominal, -1.5) * (0.88 + rnd() * 0.24),
        jx: (rnd() - 0.5) * 8,
        jy: (rnd() - 0.5) * 8,
        spin0: rnd() * TAU,
        spin: (rnd() < 0.5 ? -1 : 1) * (0.06 + rnd() * 0.45),
        alpha: dust ? 0.1 + rnd() * 0.14 : letter ? 0.22 + rnd() * 0.3 : 0.3 + rnd() * 0.35,
        ch: letter ? GLYPHS[Math.floor(rnd() * GLYPHS.length)] : null,
        size,
        pts: letter ? null : rockShape(rnd, size),
      });
    }
  });
  // Rocks first, then letters by size, so the canvas changes font as little as possible.
  return list.sort((a, b) => (a.ch ? 1 : 0) - (b.ch ? 1 : 0) || a.size - b.size);
}

/** Tiny letters and rocks tumbling round the sun in two belts, with dust between the stars. */
function Asteroids({ w, h, sky, still }: { w: number; h: number; sky: AsteroidSky | null; still: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const list = useMemo(() => makeAsteroids(w * h), [w, h]);
  const dpr = useRef(1);
  const family = useRef("serif");

  useLayoutEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    dpr.current = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(w * dpr.current);
    c.height = Math.round(h * dpr.current);
    family.current = getComputedStyle(c).fontFamily || "serif";
  }, [w, h]);

  const draw = useCallback(
    (nowMs: number) => {
      const c = canvasRef.current;
      const ctx = c?.getContext("2d");
      if (!c || !ctx) return;
      const k2 = dpr.current;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, c.width, c.height);
      if (!sky) return;
      const t = still ? 0 : orreryTime(nowMs);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      let font = "";
      let fill = "";
      for (const a of list) {
        const [k0, k1] = a.belt === 0 ? sky.belts.inner : a.belt === 1 ? sky.belts.outer : sky.belts.dust;
        const k = k0 + (k1 - k0) * a.u;
        const th = a.th0 + a.omega * t;
        const x = sky.cx + k * sky.rx * Math.cos(th) + a.jx;
        const y = sky.cy + k * sky.ry * Math.sin(th) + a.jy;
        if (x < -20 || y < -20 || x > w + 20 || y > h + 20) continue;
        const turn = a.spin0 + a.spin * t;
        const cs = Math.cos(turn) * k2;
        const sn = Math.sin(turn) * k2;
        ctx.setTransform(cs, sn, -sn, cs, x * k2, y * k2);
        ctx.globalAlpha = a.alpha;
        if (a.ch) {
          if (fill !== INK) ctx.fillStyle = fill = INK;
          const f = `italic ${a.size}px ${family.current}`;
          if (f !== font) ctx.font = font = f;
          ctx.fillText(a.ch, 0, 0);
        } else if (a.pts) {
          if (fill !== ROCK) ctx.fillStyle = fill = ROCK;
          ctx.beginPath();
          ctx.moveTo(a.pts[0], a.pts[1]);
          for (let i = 2; i < a.pts.length; i += 2) ctx.lineTo(a.pts[i], a.pts[i + 1]);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    },
    [list, sky, still, w, h]
  );

  useLayoutEffect(() => draw(Date.now()), [draw]);
  useFrameLoop(Boolean(sky) && !still, 30, draw);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none absolute left-0 top-0 font-serif [mask-image:linear-gradient(to_bottom,transparent_0%,black_14%,black_84%,transparent_97%)]"
      style={{ width: w, height: h }}
    />
  );
}

/** Your kept words as stars (the ones you love shine brighter), joined into constellations. */
function StarChart({
  words,
  lexicon,
  w,
  h,
}: {
  words: string[];
  lexicon: Record<string, LexiconWord>;
  w: number;
  h: number;
}) {
  const stars = useMemo(
    () =>
      words.map((word) => {
        const hh = hashString(word);
        const rating = lexicon[word.toLowerCase()]?.rating ?? 0;
        return {
          word,
          x: ((hh % 1000) / 1000) * w,
          y: (((hh >>> 10) % 1000) / 1000) * h,
          bright: rating >= 8,
          size: 10.5 + ((hh >>> 20) % 6),
          fade: 0.14 + ((hh >>> 5) % 8) / 100,
        };
      }),
    [words, lexicon, w, h]
  );
  const lines = useMemo(() => constellationLines(stars, Math.min(w, h) * 0.24), [stars, w, h]);

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 select-none overflow-hidden [mask-image:linear-gradient(to_bottom,transparent_0%,black_15%,black_74%,transparent_90%)]"
    >
      <svg className="absolute inset-0" width={w} height={h}>
        <g stroke={INK} strokeWidth={0.6} strokeOpacity={0.24}>
          {lines.map(([a, b]) => (
            <line key={`${a}-${b}`} x1={stars[a].x} y1={stars[a].y} x2={stars[b].x} y2={stars[b].y} />
          ))}
        </g>
        <g fill={INK}>
          {stars.map((s) =>
            s.bright ? (
              <path
                key={s.word}
                d={`M${s.x} ${s.y - 4.5}L${s.x + 1.1} ${s.y - 1.1}L${s.x + 4.5} ${s.y}L${s.x + 1.1} ${s.y + 1.1}L${s.x} ${s.y + 4.5}L${s.x - 1.1} ${s.y + 1.1}L${s.x - 4.5} ${s.y}L${s.x - 1.1} ${s.y - 1.1}Z`}
                fillOpacity={0.75}
              />
            ) : (
              <circle key={s.word} cx={s.x} cy={s.y} r={1.5} fillOpacity={0.55} />
            )
          )}
        </g>
      </svg>
      {stars.map((s) => {
        // Names sit beside their star, on whichever side has room.
        const left = s.x < w * 0.62;
        return (
          <span
            key={s.word}
            className="absolute whitespace-nowrap font-serif italic text-[#8B7355]"
            style={{
              ...(left ? { left: s.x + 6 } : { right: w - s.x + 6 }),
              top: s.y,
              fontSize: s.size,
              opacity: s.bright ? s.fade + 0.12 : s.fade,
              transform: "translateY(-50%)",
            }}
          >
            {s.word}
          </span>
        );
      })}
    </div>
  );
}

function Planet({
  orb,
  index,
  isSun,
  roomy,
  ringed,
  planet,
  moon,
  favourites,
  hidden,
  onOpen,
  register,
}: {
  orb: PlacedOrb;
  index: number;
  isSun: boolean;
  roomy: boolean;
  ringed: boolean;
  /** The planet this page belongs to; null for the sun. */
  planet: Planet | null;
  /** Earth's Moon, which the orrery swings round it. */
  moon?: { phase: number; line: string; href: string; register: (el: HTMLDivElement | null) => void };
  favourites?: string[];
  hidden: boolean;
  onOpen: (orb: PlacedOrb, e: React.MouseEvent<HTMLAnchorElement>) => void;
  /** The orrery moves this body by setting its transform every frame. */
  register: (id: OrbId, el: HTMLDivElement | null) => void;
}) {
  const { def, r } = orb;
  const d = r * 2;
  const labelSize = Math.max(14, Math.min(28, r * 0.24));
  const lineSize = Math.max(10, Math.min(13, r * 0.11));
  const showLine = r >= 44;
  const name = nameStyle(roomy);
  const px = (k: number) => Math.round(r * k);
  const enter = { delay: 0.08 * index, duration: 0.7, ease: [0.16, 0.84, 0.44, 1] as const };
  // First visit: planets bloom in. Coming back: each grows or shrinks from the size it was.
  const [from] = useState(() => lastSize[orb.id]);
  const bandTilt = -12 + (hashString(def.id) % 24);
  const bandGap = Math.max(7, r * 0.2);
  const moons = isSun || moon ? 0 : Math.min(3, orb.kept);
  const bandOpacity = planet?.id === "jupiter" ? 0.16 : planet?.id === "saturn" ? 0.09 : 0.06;

  return (
    // Sits at the body's centre; the orrery sets where that is.
    <div ref={(el) => register(orb.id, el)} className="absolute left-0 top-0 will-change-transform">
      <motion.div
        className="absolute left-0 top-0"
        initial={
          from != null
            ? { x: -from, y: -from, width: from * 2, height: from * 2, opacity: 1, scale: 1 }
            : { x: -r, y: -r, width: d, height: d, opacity: 0, scale: 0.4 }
        }
        animate={{ x: -r, y: -r, width: d, height: d, opacity: hidden ? 0 : 1, scale: 1 }}
        transition={{
          default: { type: "spring", stiffness: 60, damping: 15 },
          opacity: hidden ? { duration: 0.15 } : enter,
          scale: enter,
        }}
      >
        <div
          className="lexy-orb-float relative h-full w-full"
          style={isSun ? undefined : { animationDuration: `${8 + (index % 4) * 1.7}s`, animationDelay: `${-index * 1.3}s` }}
        >
          {isSun && <SunRays r={r} />}
          {ringed && !isSun && <PlanetRing r={r} half="back" />}
          {Array.from({ length: moons }, (_, m) => (
            <Moon key={m} r={r} index={m} color={def.hi} />
          ))}
          {moon && <EarthMoon r={r} moon={moon} />}
          <Link
            href={def.href}
            onClick={(e) => onOpen(orb, e)}
            onPointerMove={followLight}
            onPointerLeave={restLight}
            aria-label={planet ? `${planet.name}, ${planet.power}: ${def.label}. ${orb.line}` : `${def.label}: ${orb.line}`}
            className="lexy-orb relative z-[1] flex h-full w-full items-center justify-center rounded-full text-center outline-none hover:scale-[1.03] focus-visible:ring-1 focus-visible:ring-[#8B7355] focus-visible:ring-offset-[6px] focus-visible:ring-offset-[#FBF7EF] active:scale-[0.985]"
            style={{
              background: orbBackground(def),
              color: def.ink,
              boxShadow: [
                `0 ${px(0.3)}px ${px(0.55)}px -${px(0.2)}px rgba(28,25,23,0.32)`,
                `0 ${px(0.08)}px ${px(isSun ? 1.3 : 0.9)}px ${def.glow}`,
                `inset 0 0 ${px(0.14)}px rgba(255,255,255,0.12)`,
                "inset 0 0 0 1px rgba(28,25,23,0.06)",
              ].join(", "),
            }}
          >
            {!isSun && (
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 rounded-full"
                style={{
                  opacity: bandOpacity,
                  backgroundImage: `repeating-linear-gradient(${planet?.id === "jupiter" ? 0 : bandTilt}deg, transparent 0 ${bandGap}px, currentColor ${bandGap}px ${bandGap + (planet?.id === "jupiter" ? 2.5 : 1)}px)`,
                }}
              />
            )}
            {!isSun && (
              // The night side, turned away from the sun as the planet travels.
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 rounded-full"
                style={{ background: "linear-gradient(var(--away, 135deg), rgba(18,10,6,0) 42%, rgba(18,10,6,0.36) 100%)" }}
              />
            )}
            <span aria-hidden className="lexy-orb-sheen pointer-events-none absolute inset-0 rounded-full" />
            <span aria-hidden className="lexy-orb-rim pointer-events-none absolute inset-0 rounded-full" />
            <span aria-hidden className="lexy-grain pointer-events-none absolute inset-0 rounded-full opacity-[0.18] mix-blend-overlay" />
            {favourites && favourites.length > 0 && r >= 72 && <FavouriteRing words={favourites} r={r} />}
            {isSun ? (
              <span className="relative block px-[15%]">
                <span className="block font-serif leading-[1.12] tracking-[-0.01em]" style={{ fontSize: labelSize }}>
                  {def.label}
                </span>
                {showLine && (
                  <>
                    <span aria-hidden className="mx-auto mt-2 block h-px w-5 bg-current opacity-30" />
                    <span className="mt-1.5 block leading-snug tracking-[0.01em] opacity-70" style={{ fontSize: lineSize }}>
                      {orb.line}
                    </span>
                  </>
                )}
              </span>
            ) : (
              // Engraved beneath the planet, the way a chart names its bodies.
              <span
                className="absolute left-1/2 top-full mt-1.5 -translate-x-1/2 text-center"
                style={{ width: name.maxW, textShadow: "0 0 8px #FBF7EF, 0 0 3px #FBF7EF, 0 0 1px #FBF7EF" }}
              >
                <span className="block font-serif leading-[1.15] text-[#2C2420]" style={{ fontSize: name.size }}>
                  {orb.lines.map((l) => (
                    <span key={l} className={`block ${roomy ? "" : "whitespace-nowrap"}`}>
                      {l}
                    </span>
                  ))}
                </span>
                {planet && (
                  <span className="mt-0.5 block font-serif italic leading-tight text-[#8B7355]" style={{ fontSize: name.lineSize }}>
                    {planet.power}
                  </span>
                )}
                {roomy && (
                  <span className="mt-1 block font-serif italic leading-snug text-[#8B7355]" style={{ fontSize: name.lineSize }}>
                    {orb.line}
                  </span>
                )}
              </span>
            )}
            {orb.fresh && (
              <span
                aria-hidden
                className="lexy-orb-new pointer-events-none absolute -inset-[5px] rounded-full text-[#8B7355]"
              />
            )}
          </Link>
          {ringed && !isSun && <PlanetRing r={r} half="front" />}
        </div>
      </motion.div>
    </div>
  );
}

/** The highlight leans toward the pointer, the way light moves on glass as you tilt it. */
function followLight(e: React.PointerEvent<HTMLElement>) {
  const el = e.currentTarget;
  const b = el.getBoundingClientRect();
  const x = (e.clientX - b.left) / b.width;
  const y = (e.clientY - b.top) / b.height;
  el.style.setProperty("--lx", `${18 + x * 40}%`);
  el.style.setProperty("--ly", `${12 + y * 34}%`);
}

/** …and settles back toward the sun. */
function restLight(e: React.PointerEvent<HTMLElement>) {
  const el = e.currentTarget;
  el.style.removeProperty("--lx");
  el.style.removeProperty("--ly");
}

/** Fine engraved rays around the sun, turning very slowly. */
function SunRays({ r }: { r: number }) {
  const n = 32;
  const box = r * 2.7;
  const c = box / 2;
  return (
    <svg
      aria-hidden
      className="lexy-orb-spin pointer-events-none absolute"
      width={box}
      height={box}
      style={{ left: r - c, top: r - c, animationDuration: "240s" }}
    >
      <g stroke={INK} strokeLinecap="round">
        {Array.from({ length: n }, (_, i) => {
          const a = (i / n) * Math.PI * 2;
          const long = i % 2 === 0;
          const r0 = r * 1.1;
          const r1 = r * (long ? 1.3 : 1.2);
          return (
            <line
              key={i}
              x1={c + Math.cos(a) * r0}
              y1={c + Math.sin(a) * r0}
              x2={c + Math.cos(a) * r1}
              y2={c + Math.sin(a) * r1}
              strokeWidth={long ? 1 : 0.7}
              strokeOpacity={long ? 0.5 : 0.32}
            />
          );
        })}
      </g>
      <circle cx={c} cy={c} r={r * 1.05} fill="none" stroke={INK} strokeOpacity={0.3} strokeWidth={0.7} />
    </svg>
  );
}

/** A tilted ring: the back half passes behind the planet, the front half across it. */
function PlanetRing({ r, half }: { r: number; half: "back" | "front" }) {
  const rx = r * 1.62;
  const ry = r * 0.36;
  const w = rx * 2 + 8;
  const h = r * 2 + 8;
  const id = `ring-clip-${half}-${Math.round(r)}`;
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute"
      width={w}
      height={h}
      style={{ left: r - w / 2, top: r - h / 2, zIndex: half === "front" ? 2 : 0 }}
    >
      <defs>
        <clipPath id={id}>
          <rect x={-w} y={half === "front" ? 0 : -h} width={w * 2} height={h} />
        </clipPath>
      </defs>
      <g transform={`translate(${w / 2} ${h / 2}) rotate(-16)`}>
        <ellipse
          rx={rx}
          ry={ry}
          fill="none"
          stroke={INK}
          strokeWidth={Math.max(1.6, r * 0.035)}
          strokeOpacity={half === "front" ? 0.75 : 0.45}
          clipPath={`url(#${id})`}
        />
        <ellipse
          rx={rx * 0.9}
          ry={ry * 0.9}
          fill="none"
          stroke={INK}
          strokeWidth={0.7}
          strokeOpacity={half === "front" ? 0.5 : 0.3}
          clipPath={`url(#${id})`}
        />
      </g>
    </svg>
  );
}

/**
 * Earth's Moon, as it is tonight. It holds feelings: tap it to name one. The orrery moves it
 * round Earth every frame, in front on the way past and behind on the way back.
 */
function EarthMoon({
  r,
  moon,
}: {
  r: number;
  moon: { phase: number; line: string; href: string; register: (el: HTMLDivElement | null) => void };
}) {
  const m = moonOrbit(r);
  const size = m.mr * 2;
  return (
    <div ref={moon.register} className="absolute left-0 top-0 will-change-transform" style={{ transform: `translate3d(${r + m.d}px, ${r}px, 0)` }}>
      <Link
        href={moon.href}
        aria-label={`The Moon, feelings: Articulate. ${moonPhaseName(moon.phase)} tonight. ${moon.line}`}
        className="absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full outline-none focus-visible:ring-1 focus-visible:ring-[#8B7355]"
      >
        <span className="drop-shadow-[0_1px_2px_rgba(28,25,23,0.25)]">
          <MoonGlyph phase={moon.phase} size={size} />
        </span>
      </Link>
    </div>
  );
}

/** A small moon for a word you kept here, circling just outside the planet. */
function Moon({ r, index, color }: { r: number; index: number; color: string }) {
  const orbit = r + 7 + index * 5;
  const size = Math.max(4, Math.min(6.5, r * 0.09));
  return (
    <span
      aria-hidden
      className="lexy-orb-spin pointer-events-none absolute"
      style={{
        left: r - orbit,
        top: r - orbit,
        width: orbit * 2,
        height: orbit * 2,
        animationDuration: `${26 + index * 14}s`,
        animationDelay: `${-index * 9}s`,
      }}
    >
      <span
        className="absolute left-1/2 top-0 rounded-full"
        style={{
          width: size,
          height: size,
          transform: "translate(-50%, -50%)",
          background: `radial-gradient(circle at 35% 30%, #FFFDF7, ${color} 70%)`,
          boxShadow: "0 0 0 0.5px rgba(28,25,23,0.25)",
        }}
      />
    </span>
  );
}

/** Your favourite words circling slowly inside the sun. */
function FavouriteRing({ words, r }: { words: string[]; r: number }) {
  const ring = r * 0.74;
  const size = Math.max(9.5, Math.min(13, r * 0.075));
  return (
    <span aria-hidden className="lexy-orb-spin pointer-events-none absolute inset-0">
      {words.map((w, i) => {
        const angle = (i / words.length) * 360;
        return (
          <span
            key={w}
            className="absolute left-1/2 top-1/2 whitespace-nowrap font-serif italic opacity-35"
            style={{
              fontSize: size,
              transform: `translate(-50%, -50%) rotate(${angle}deg) translateY(-${ring}px)`,
            }}
          >
            {w}
          </span>
        );
      })}
    </span>
  );
}

/** Landing: the tapped planet swells to fill the screen and settles into the page's parchment. */
function BloomOverlay({ bloom, onDone }: { bloom: Bloom; onDone: () => void }) {
  const done = useRef(false);
  const reach = Math.hypot(
    Math.max(bloom.vx, window.innerWidth - bloom.vx),
    Math.max(bloom.vy, window.innerHeight - bloom.vy)
  );
  const ease = [0.7, 0, 0.3, 1] as const;
  return (
    <div aria-hidden className="fixed inset-0 z-[70]">
      <motion.div
        className="absolute overflow-hidden rounded-full"
        style={{
          left: bloom.vx - bloom.r,
          top: bloom.vy - bloom.r,
          width: bloom.r * 2,
          height: bloom.r * 2,
          background: orbBackground(bloom.def),
        }}
        initial={{ scale: 1 }}
        animate={{ scale: (reach / bloom.r) * 1.05 }}
        transition={{ duration: 0.65, ease }}
        onAnimationComplete={() => {
          if (done.current) return;
          done.current = true;
          onDone();
        }}
      >
        <motion.div
          className="h-full w-full bg-[#FEFCF8]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.55, delay: 0.1, ease }}
        />
      </motion.div>
      <motion.span
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4, duration: 0.4 }}
        className="absolute inset-0 flex items-center justify-center font-serif text-2xl italic text-[#8B7355]"
      >
        {homeName(bloom.id)}
      </motion.span>
    </div>
  );
}
