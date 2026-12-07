"use client";

import { planetById, planetsDay, rulerOf, moonLitPath, WEEKDAYS, dateAtNoon } from "@/lib/planets";
import { constellations, ringOf, streakOf, type TodayDay } from "@/lib/today";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { useId, useMemo, useState } from "react";

/** Gold ink, as on the chart. */
const INK = "#A8875C";
const STAR = "#B8955E";

/** The Moon as it is tonight: the lit part bright, the dark part a faint disc. */
export function MoonGlyph({ phase, size }: { phase: number; size: number }) {
  const uid = useId().replace(/:/g, "");
  const r = size / 2 - 0.8;
  return (
    <svg aria-hidden width={size} height={size} viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`} className="block overflow-visible">
      <defs>
        <radialGradient id={`${uid}-lit`} cx="40%" cy="35%" r="75%">
          <stop offset="0" stopColor="#FFFDF7" />
          <stop offset="0.7" stopColor="#EAE3D3" />
          <stop offset="1" stopColor="#CFC6B4" />
        </radialGradient>
        <clipPath id={`${uid}-clip`}>
          <path d={moonLitPath(phase, r)} />
        </clipPath>
      </defs>
      <circle r={r} fill="#4A443C" fillOpacity={0.2} stroke="rgba(28,25,23,0.38)" strokeWidth={0.7} />
      <path d={moonLitPath(phase, r)} fill={`url(#${uid}-lit)`} />
      <g clipPath={`url(#${uid}-clip)`} fill="#8E8573" fillOpacity={0.22}>
        <circle cx={-r * 0.28} cy={-r * 0.22} r={r * 0.2} />
        <circle cx={r * 0.3} cy={r * 0.18} r={r * 0.14} />
        <circle cx={-r * 0.05} cy={r * 0.45} r={r * 0.1} />
      </g>
    </svg>
  );
}

/** A ring that fills as the day's steps are done, with the day's planet at its heart. */
export function TodayRing({ day, date, size = 44 }: { day: TodayDay | undefined; date: string; size?: number }) {
  const p = rulerOf(date);
  const r = size / 2 - 3;
  const c = 2 * Math.PI * r;
  const k = ringOf(day);
  return (
    <span className="relative block shrink-0" style={{ width: size, height: size }}>
      <svg aria-hidden width={size} height={size} className="absolute inset-0 -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={INK} strokeOpacity={0.2} strokeWidth={2.5} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={INK}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={false}
          animate={{ strokeDashoffset: c * (1 - k) }}
          transition={{ type: "spring", stiffness: 60, damping: 16 }}
        />
      </svg>
      <span aria-hidden className="absolute inset-0 flex items-center justify-center font-serif text-[#5E4626]" style={{ fontSize: size * 0.42 }}>
        {p.glyph}
      </span>
    </span>
  );
}

/** Home's way into today: the day's planet, how far round the ring you are, and your run of nights. */
export function TodayChip({ days, date }: { days: TodayDay[]; date: string }) {
  const day = days.find((d) => d.date === date);
  const p = rulerOf(date);
  const weekday = WEEKDAYS[dateAtNoon(date).getDay()];
  const streak = streakOf(days, date);
  const status = day?.finishedAt
    ? `${weekday}'s star is in your sky`
    : day && day.done.length > 0
      ? `${weekday} · ${day.done.length} of 5 done`
      : `${weekday} · your ten minutes`;
  const run = streak.nights >= 2 ? ` · ${streak.nights} nights running` : "";
  return (
    <Link
      href="/today"
      className="mx-auto flex min-h-14 w-full max-w-[20rem] items-center gap-3 rounded-full border border-[#A8875C]/40 bg-[#FFFDF8]/85 py-1.5 pl-1.5 pr-5 text-left shadow-[0_4px_18px_rgba(139,115,85,0.14)] backdrop-blur-sm transition active:scale-[0.98]"
    >
      <TodayRing day={day} date={date} />
      <span className="min-w-0">
        <span className="block truncate font-serif text-[15px] leading-tight text-[#1C1917]">
          Today · {planetsDay(p)}
        </span>
        <span className="mt-0.5 block truncate text-[11.5px] text-[#8B7355]">
          {status}
          {run}
        </span>
      </span>
    </Link>
  );
}

// ── Your days, as stars ───────────────────────────────────────

/** Where each week's constellation sits, as shares of the sky: out in the corners, clear of the sun. */
const ANCHORS: [number, number][] = [
  [0.2, 0.12],
  [0.8, 0.13],
  [0.19, 0.88],
  [0.81, 0.87],
  [0.5, 0.05],
  [0.09, 0.5],
  [0.91, 0.5],
  [0.5, 0.96],
];

function seeded(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashOf(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A week's seven places: a wandering line that is the same shape every visit. */
function weekShape(week: string): [number, number][] {
  const rnd = seeded(hashOf(week));
  let a = rnd() * Math.PI * 2;
  const pts: [number, number][] = [[0, 0]];
  for (let i = 1; i < 7; i++) {
    a += (rnd() - 0.5) * 2.2;
    const step = 0.7 + rnd() * 0.5;
    const [x, y] = pts[i - 1];
    pts.push([x + Math.cos(a) * step, y + Math.sin(a) * step]);
  }
  const cx = pts.reduce((s, p) => s + p[0], 0) / 7;
  const cy = pts.reduce((s, p) => s + p[1], 0) / 7;
  const reach = Math.max(...pts.map(([x, y]) => Math.hypot(x - cx, y - cy))) || 1;
  return pts.map(([x, y]) => [(x - cx) / reach, (y - cy) / reach]);
}

interface PlacedStar {
  day: TodayDay;
  x: number;
  y: number;
}

/**
 * Every day you closed is a star in Home's sky, and each week's stars join into a constellation
 * with the name you gave it. A star with a story shines brightest. Tap one to read its day.
 */
export function DayStars({
  days,
  names,
  w,
  h,
  today,
}: {
  days: TodayDay[];
  names: Record<string, string>;
  w: number;
  h: number;
  today: string;
}) {
  const [open, setOpen] = useState<TodayDay | null>(null);
  const weeks = useMemo(() => {
    const short = Math.min(w, h);
    const spread = Math.max(26, short * 0.11);
    return constellations(days).map(({ week, stars }, k) => {
      const [ax, ay] = ANCHORS[k % ANCHORS.length];
      const lap = Math.floor(k / ANCHORS.length);
      const shape = weekShape(week);
      const ox = ax * w + (lap ? (seeded(k)() - 0.5) * spread : 0);
      const oy = ay * h + (lap ? (seeded(k + 7)() - 0.5) * spread : 0);
      const placed: PlacedStar[] = stars.map((day) => {
        const i = (dateAtNoon(day.date).getDay() + 6) % 7;
        const x = Math.min(w - 14, Math.max(14, ox + shape[i][0] * spread));
        const y = Math.min(h - 14, Math.max(14, oy + shape[i][1] * spread));
        return { day, x, y };
      });
      return { week, name: names[week] ?? "", stars: placed, ox, oy, spread };
    });
  }, [days, names, w, h]);

  if (!weeks.length) return null;
  return (
    <>
      <svg aria-hidden className="pointer-events-none absolute inset-0 overflow-visible" width={w} height={h}>
        <g stroke={STAR} strokeWidth={0.8} strokeOpacity={0.5}>
          {weeks.map(({ week, stars }) =>
            stars.slice(1).map((s, i) => (
              <line key={`${week}-${s.day.date}`} x1={stars[i].x} y1={stars[i].y} x2={s.x} y2={s.y} />
            ))
          )}
        </g>
        {weeks.map(({ week, name, stars, oy, spread }) => {
          if (!name || !stars.length) return null;
          const cx = stars.reduce((a, s) => a + s.x, 0) / stars.length;
          const below = Math.min(h - 6, Math.max(...stars.map((s) => s.y)) + 16);
          const y = oy > h * 0.6 ? Math.max(10, Math.min(...stars.map((s) => s.y)) - 10) : below;
          return (
            <text
              key={`name-${week}`}
              x={Math.min(w - 40, Math.max(40, cx))}
              y={Number.isFinite(y) ? y : oy + spread}
              textAnchor="middle"
              className="font-serif"
              fontStyle="italic"
              fontSize={11}
              fill="#8B7355"
              fillOpacity={0.85}
              letterSpacing="0.06em"
            >
              {name}
            </text>
          );
        })}
      </svg>
      {weeks.flatMap(({ stars }) =>
        stars.map((s) => {
          const bright = Boolean(s.day.story);
          const fresh = s.day.date === today;
          const size = bright ? 8.5 : 6;
          return (
            <button
              key={s.day.date}
              type="button"
              onClick={() => setOpen(s.day)}
              aria-label={`${WEEKDAYS[dateAtNoon(s.day.date).getDay()]} ${s.day.date}: ${planetById(s.day.planet).name}${
                s.day.story ? `. ${s.day.story}` : ""
              }`}
              className="absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center"
              style={{ left: s.x, top: s.y }}
            >
              <motion.svg
                aria-hidden
                width={size * 2 + 6}
                height={size * 2 + 6}
                viewBox={`${-size - 3} ${-size - 3} ${size * 2 + 6} ${size * 2 + 6}`}
                initial={fresh ? { scale: 0, rotate: -40, opacity: 0 } : false}
                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                transition={{ type: "spring", stiffness: 120, damping: 12, delay: 0.4 }}
                style={{ filter: `drop-shadow(0 0 ${bright ? 5 : 3}px rgba(214,180,110,${bright ? 0.85 : 0.55}))` }}
              >
                <path
                  d={`M0 ${-size}L${size * 0.24} ${-size * 0.24}L${size} 0L${size * 0.24} ${size * 0.24}L0 ${size}L${-size * 0.24} ${
                    size * 0.24
                  }L${-size} 0L${-size * 0.24} ${-size * 0.24}Z`}
                  fill={bright ? "#C9A35B" : STAR}
                  fillOpacity={bright ? 1 : 0.8}
                />
              </motion.svg>
            </button>
          );
        })
      )}
      <AnimatePresence>
        {open && (
          <motion.div
            key={open.date}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            className="absolute inset-x-4 bottom-2 z-30 mx-auto max-w-sm rounded-2xl border border-[#A8875C]/35 bg-[#FFFDF8]/95 p-4 text-left shadow-[0_10px_30px_rgba(28,25,23,0.16)] backdrop-blur"
            role="dialog"
            aria-label="This star's day"
          >
            <StarStory day={open} onClose={() => setOpen(null)} />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/** What a star holds: its day, its planet, and what happened. */
export function StarStory({ day, onClose }: { day: TodayDay; onClose?: () => void }) {
  const p = planetById(day.planet);
  const when = dateAtNoon(day.date).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8B7355]">
          {when} · {p.glyph} {p.name}
        </p>
        {onClose && (
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 -mt-2 flex h-9 w-9 items-center justify-center text-lg text-[#B0A898]">
            ×
          </button>
        )}
      </div>
      {day.story ? (
        <p className="mt-1.5 font-serif text-[16px] leading-snug text-[#1C1917]">“{day.story}”</p>
      ) : day.dare?.accepted ? (
        <p className="mt-1.5 font-serif text-[15px] italic leading-snug text-[#6A6360]">
          You took {p.name.startsWith("The ") ? `the ${p.name.slice(4)}` : p.name}&apos;s dare: {day.dare.text}
        </p>
      ) : (
        <p className="mt-1.5 font-serif text-[15px] italic leading-snug text-[#6A6360]">A quiet star: you showed up.</p>
      )}
      {day.recall.some((r) => r.sentence.trim()) && (
        <p className="mt-2 text-[12px] text-[#8B7355]">
          Words that came back: {day.recall.filter((r) => r.sentence.trim()).map((r) => r.word).join(", ")}
        </p>
      )}
    </div>
  );
}
