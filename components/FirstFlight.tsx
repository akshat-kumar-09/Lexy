"use client";

import { MoonGlyph } from "@/components/Sky";
import { RateBar } from "@/components/RateBar";
import { FLIGHT, OPEN_FLIGHT_EVENT, afterCut, markFlown, type Challenge, type FlightStop } from "@/lib/flight";
import { FAVOURITE_THRESHOLD, NOT_FOR_ME_BELOW } from "@/lib/lexyCopy";
import { localISODate, orbBackground, orbById } from "@/lib/orbs";
import { WEEKDAYS, moonPhase, moonPhaseName, planetById, planetsDay, rulerOf, type Planet } from "@/lib/planets";
import { seedOf, shuffled } from "@/lib/shuffle";
import { playLevelUp, playRight, playWrong } from "@/lib/sound";
import { useLexicon, todayISODate } from "@/lib/store";
import { outfitById } from "@/lib/voice";
import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

const SHAKE = { x: [0, -8, 8, -5, 5, 0], transition: { duration: 0.38 } };

/** A few fixed stars behind the flight. */
const STARS = Array.from({ length: 46 }, (_, i) => {
  const a = Math.sin(i * 12.9898) * 43758.5453;
  const b = Math.sin(i * 78.233) * 12345.6789;
  return { x: (a - Math.floor(a)) * 100, y: (b - Math.floor(b)) * 100, r: i % 7 === 0 ? 1.6 : 0.9, o: 0.25 + ((i * 37) % 50) / 100 };
});

/**
 * Your first flight: across the solar system of English, Sun outwards. Each planet sleeps until
 * you make the one move that shows its power, and then it lights up and says where it lives.
 */
export function FirstFlight() {
  const [open, setOpen] = useState(false);
  /** -1 is take-off; FLIGHT.length is landing. */
  const [at, setAt] = useState(-1);
  const [awake, setAwake] = useState<boolean[]>(() => FLIGHT.map(() => false));
  const router = useRouter();
  const scroller = useRef<HTMLDivElement>(null);

  // Each planet starts at the top of the screen.
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [at]);

  useEffect(() => {
    const go = (e: Event) => {
      setAt((e as CustomEvent<{ fromWelcome?: boolean }>).detail?.fromWelcome ? 0 : -1);
      setAwake(FLIGHT.map(() => false));
      setOpen(true);
    };
    window.addEventListener(OPEN_FLIGHT_EVENT, go);
    return () => window.removeEventListener(OPEN_FLIGHT_EVENT, go);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;

  function close(go?: string) {
    markFlown();
    setOpen(false);
    if (go) router.push(go);
  }

  const stop = at >= 0 && at < FLIGHT.length ? FLIGHT[at] : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Your first flight through the planets"
      className="lexy-fade fixed inset-0 z-[105] flex flex-col overflow-hidden bg-[#141110] text-[#F5EFE0]"
      style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full">
        {STARS.map((s, i) => (
          <circle key={i} cx={`${s.x}%`} cy={`${s.y}%`} r={s.r} fill="#F5EFE0" opacity={s.o} />
        ))}
      </svg>

      <div className="relative flex min-h-14 items-center gap-3 px-4">
        <Trail at={at} awake={awake} />
        <button
          type="button"
          onClick={() => close()}
          className="min-h-11 shrink-0 px-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7C7264] active:text-[#C9A86A]"
        >
          {at >= FLIGHT.length ? "Close" : "Skip"}
        </button>
      </div>

      <div ref={scroller} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-8">
        <div className="mx-auto w-full max-w-md">
          {at === -1 && <TakeOff onGo={() => setAt(0)} />}
          {stop && (
            <Stop
              key={stop.planet}
              stop={stop}
              last={at === FLIGHT.length - 1}
              awake={awake[at]}
              onWake={() => {
                playLevelUp();
                setAwake((a) => a.map((v, i) => v || i === at));
              }}
              onNext={() => setAt((n) => n + 1)}
            />
          )}
          {at >= FLIGHT.length && <Landing onGo={close} />}
        </div>
      </div>
    </div>
  );
}

/** The planets crossed so far, as a line of lights. */
function Trail({ at, awake }: { at: number; awake: boolean[] }) {
  return (
    <ol className="flex flex-1 items-center justify-center gap-2.5" aria-label={`${awake.filter(Boolean).length} of ${FLIGHT.length} awake`}>
      {FLIGHT.map((s, i) => {
        const p = planetById(s.planet);
        const orb = orbById(p.orbs[0]);
        const lit = awake[i];
        return (
          <li key={s.planet} aria-hidden className="relative grid place-items-center">
            <motion.span
              initial={false}
              animate={{ opacity: lit ? 1 : i === at ? 0.7 : 0.22, scale: i === at ? 1.25 : 1 }}
              className="block h-3 w-3 rounded-full"
              style={{ background: orbBackground(orb), boxShadow: lit ? `0 0 10px ${orb.glow}` : "none" }}
            />
            {i === at && <span className="absolute -inset-1.5 rounded-full border border-[#C9A86A]/60" />}
          </li>
        );
      })}
    </ol>
  );
}

function TakeOff({ onGo }: { onGo: () => void }) {
  return (
    <div className="flex min-h-[70dvh] flex-col items-center justify-center text-center">
      <p className="lexy-rise text-[11px] font-semibold uppercase tracking-[0.24em] text-[#C9A86A]">Your first flight</p>
      <h2 className="lexy-rise mt-5 font-serif text-[2rem] font-bold italic leading-tight" style={{ animationDelay: "0.15s" }}>
        English is a solar system.
      </h2>
      <p className="lexy-rise mt-4 text-[15px] leading-relaxed text-[#B7AC9C]" style={{ animationDelay: "0.3s" }}>
        Every planet is the best at one power of language. They&apos;re asleep. Fly from the Sun outwards, and wake each one with a single move.
      </p>
      <p className="lexy-rise mt-3 text-[13px] text-[#8F8577]" style={{ animationDelay: "0.4s" }}>
        Eight stops. About two minutes.
      </p>
      <button
        type="button"
        onClick={onGo}
        className="lexy-rise mt-9 min-h-12 w-full max-w-xs rounded-full bg-[#C9A86A] text-sm font-semibold text-[#1C1917] shadow-[0_6px_22px_rgba(201,168,106,0.35)] active:scale-[0.98]"
        style={{ animationDelay: "0.5s" }}
      >
        Take off
      </button>
    </div>
  );
}

/* ── A planet ──────────────────────────────────────────────── */

function PlanetDisc({ planet, awake, size = 112 }: { planet: Planet; awake: boolean; size?: number }) {
  const [phase] = useState(() => moonPhase(Date.now()));
  const orb = orbById(planet.orbs[0]);
  const sleep = awake ? "none" : "grayscale(0.85) brightness(0.45)";
  return (
    <motion.div
      initial={false}
      animate={{ scale: awake ? [1, 1.12, 1] : 1 }}
      transition={{ duration: 0.6 }}
      className="relative mx-auto grid place-items-center"
      style={{ width: size * 1.7, height: size * 1.15 }}
    >
      {awake && (
        <motion.span
          aria-hidden
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          className="absolute rounded-full blur-2xl"
          style={{ width: size * 1.3, height: size * 1.3, background: planet.id === "moon" ? "rgba(234,227,211,0.25)" : orb.glow }}
        />
      )}
      {planet.id === "moon" ? (
        <span className="relative grid place-items-center rounded-full bg-[#2B2622]" style={{ width: size, height: size, filter: sleep, transition: "filter .6s" }}>
          <MoonGlyph phase={phase} size={size} />
        </span>
      ) : (
        <span className="relative" style={{ width: size, height: size, filter: sleep, transition: "filter .6s" }}>
          {planet.id === "saturn" && <Ring size={size} half="back" />}
          <span
            className="absolute inset-0 overflow-hidden rounded-full"
            style={{
              background: orbBackground(orb),
              boxShadow: planet.id === "sun" && awake ? "0 0 60px rgba(255,214,140,0.55)" : "inset -10px -12px 24px rgba(0,0,0,0.35)",
            }}
          >
            {planet.id === "jupiter" && (
              <span
                className="absolute inset-0"
                style={{
                  background:
                    "repeating-linear-gradient(180deg, transparent 0 11%, rgba(110,70,35,0.32) 11% 16%, transparent 16% 24%, rgba(250,230,200,0.18) 24% 27%)",
                }}
              />
            )}
          </span>
          {planet.id === "saturn" && <Ring size={size} half="front" />}
        </span>
      )}
    </motion.div>
  );
}

function Ring({ size, half }: { size: number; half: "back" | "front" }) {
  const w = size * 1.75;
  const h = size * 0.5;
  return (
    <svg
      aria-hidden
      width={w}
      height={h}
      viewBox={`${-w / 2} ${-h / 2} ${w} ${h}`}
      className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
      style={{ zIndex: half === "front" ? 2 : 0 }}
    >
      <defs>
        <clipPath id={`ring-${half}`}>
          <rect x={-w / 2} y={half === "back" ? -h / 2 : 0} width={w} height={h / 2} />
        </clipPath>
      </defs>
      <g clipPath={`url(#ring-${half})`} transform="rotate(-12)">
        <ellipse rx={w * 0.47} ry={h * 0.3} fill="none" stroke="#D8C08F" strokeOpacity={0.75} strokeWidth={size * 0.07} />
        <ellipse rx={w * 0.38} ry={h * 0.22} fill="none" stroke="#B89A66" strokeOpacity={0.6} strokeWidth={size * 0.03} />
      </g>
    </svg>
  );
}

function Stop({
  stop,
  last,
  awake,
  onWake,
  onNext,
}: {
  stop: FlightStop;
  last: boolean;
  awake: boolean;
  onWake: () => void;
  onNext: () => void;
}) {
  const p = planetById(stop.planet);
  const nextPlanet = last ? null : planetById(FLIGHT[FLIGHT.indexOf(stop) + 1].planet);
  const nextRef = useRef<HTMLButtonElement>(null);
  return (
    <motion.div initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4 }}>
      <PlanetDisc planet={p} awake={awake} />
      <div className="text-center">
        <p className="font-serif text-[24px] font-bold leading-tight">
          <span aria-hidden className="mr-1.5 text-[#C9A86A]">
            {p.glyph}
          </span>
          {p.name}
          <span className="ml-2 text-[15px] font-normal italic text-[#A89B86]">{p.graha}</span>
        </p>
        <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C9A86A]">
          {p.title} · {p.power}
        </p>
        <p className="mt-4 font-serif text-[16px] italic leading-relaxed text-[#E4DACB]">{stop.says}</p>
      </div>

      <div className="mt-6">
        <ChallengeView challenge={stop.challenge} done={awake} onSolved={onWake} />
      </div>

      <AnimatePresence>
        {awake && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            onAnimationComplete={() => nextRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" })}
            className="mt-6"
          >
            <p className="rounded-xl border border-[#3D3830] bg-[#1F1B18] px-4 py-3.5 text-[14px] leading-relaxed text-[#D8CDBD]">{stop.after}</p>
            <button
              ref={nextRef}
              type="button"
              onClick={onNext}
              className="mt-5 min-h-12 w-full rounded-full bg-[#C9A86A] text-sm font-semibold text-[#1C1917] shadow-[0_6px_22px_rgba(201,168,106,0.35)] active:scale-[0.98]"
            >
              {nextPlanet ? `On to ${nextPlanet.id === "moon" ? "the Moon" : nextPlanet.name} →` : "Land →"}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

/* ── The moves ─────────────────────────────────────────────── */

function ChallengeView({ challenge, done, onSolved }: { challenge: Challenge; done: boolean; onSolved: () => void }) {
  switch (challenge.kind) {
    case "rate":
      return <RateMove c={challenge} done={done} onSolved={onSolved} />;
    case "pick":
      return <PickMove c={challenge} done={done} onSolved={onSolved} />;
    case "voice":
      return <VoiceMove c={challenge} done={done} onSolved={onSolved} />;
    case "order":
      return <OrderMove c={challenge} done={done} onSolved={onSolved} />;
    case "cut":
      return <CutMove c={challenge} done={done} onSolved={onSolved} />;
  }
}

function Prompt({ children, setup }: { children: React.ReactNode; setup?: string }) {
  return (
    <div className="mb-4 text-center">
      {setup && <p className="text-[15px] leading-relaxed text-[#D8CDBD]">{setup}</p>}
      <p className={`text-[12px] font-semibold uppercase tracking-[0.16em] text-[#A89B86] ${setup ? "mt-2" : ""}`}>{children}</p>
    </div>
  );
}

function Reply({ text, good }: { text: string | null; good: boolean }) {
  return (
    <AnimatePresence mode="wait">
      {text && (
        <motion.p
          key={text}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className={`mt-4 text-center font-serif text-[15px] italic leading-snug ${good ? "text-[#D9C29A]" : "text-[#E8B7A8]"}`}
        >
          {text}
        </motion.p>
      )}
    </AnimatePresence>
  );
}

function RateMove({ c, done, onSolved }: { c: Extract<Challenge, { kind: "rate" }>; done: boolean; onSolved: () => void }) {
  const upsertWord = useLexicon((s) => s.upsertWord);
  const saved = useLexicon((s) => s.words[c.word.word]);
  const [rating, setRating] = useState<number | null>(null);

  function rate(v: number) {
    const existing = useLexicon.getState().words[c.word.word];
    upsertWord({
      ...c.word,
      lexy_definition: c.word.definition,
      ...existing,
      added: existing?.added ?? todayISODate(),
      source: existing?.source ?? "deep_dive",
      rating: v,
    });
    setRating(v);
    if (!done) {
      playRight();
      onSolved();
    }
  }

  const shown = rating ?? (done ? saved?.rating ?? null : null);
  const reply =
    shown == null
      ? null
      : shown >= FAVOURITE_THRESHOLD
        ? "A favourite. Your first word is in your lexicon."
        : shown >= NOT_FOR_ME_BELOW
          ? "Kept. Lexy will bring it back to you."
          : "Not for you, and Lexy has learnt that too.";

  return (
    <div>
      <Prompt>{c.prompt}</Prompt>
      <div className="rounded-2xl bg-[#FEFCF8] px-4 pb-4 pt-5 text-[#1C1917]">
        <p className="font-serif text-[26px] font-bold leading-tight">{c.word.word}</p>
        <p className="mt-0.5 text-[13px] text-[#8B7355]">
          {c.word.pronunciation} · {c.word.part_of_speech}
        </p>
        <p className="mt-2.5 text-[14px] leading-snug text-[#4A4340]">{c.word.definition}</p>
        <p className="mt-2 border-l-2 border-[#EDE8E0] pl-3 font-serif text-[14px] italic text-[#8B7355]">“{c.word.example}”</p>
        <div className="mt-4">
          <RateBar value={shown} onCommit={rate} size="compact" label={`Rate “${c.word.word}”`} />
        </div>
      </div>
      <Reply text={reply} good />
    </div>
  );
}

function PickMove({ c, done, onSolved }: { c: Extract<Challenge, { kind: "pick" }>; done: boolean; onSolved: () => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  const [left, setLeft] = useState<number | null>(c.seconds ?? null);
  const [round, setRound] = useState(0);
  const timed = c.seconds != null;
  const won = done || (picked != null && c.options[picked].right);

  useEffect(() => {
    if (!timed || won) return;
    const start = Date.now();
    const id = window.setInterval(() => {
      const l = Math.max(0, (c.seconds ?? 0) - (Date.now() - start) / 1000);
      setLeft(l);
      if (l <= 0) window.clearInterval(id);
    }, 100);
    return () => window.clearInterval(id);
  }, [timed, won, round, c.seconds]);

  const outOfTime = timed && !won && left != null && left <= 0;

  function pick(i: number) {
    if (won || outOfTime) return;
    setPicked(i);
    if (c.options[i].right) {
      playRight();
      onSolved();
    } else {
      playWrong();
    }
  }

  return (
    <div>
      <Prompt setup={c.setup}>{c.prompt}</Prompt>
      {timed && !done && (
        <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-[#2A2520]" aria-label={`${Math.ceil(left ?? 0)} seconds left`}>
          <div
            className="h-full rounded-full bg-[#C9A86A] transition-[width] duration-100 ease-linear"
            style={{ width: `${won ? 100 : ((left ?? 0) / (c.seconds ?? 1)) * 100}%` }}
          />
        </div>
      )}
      <div className="space-y-2.5">
        {c.options.map((o, i) => {
          const chosen = picked === i;
          const good = chosen && o.right;
          return (
            <motion.button
              key={`${round}-${i}`}
              type="button"
              onClick={() => pick(i)}
              animate={chosen && !o.right ? SHAKE : undefined}
              className={`min-h-14 w-full rounded-2xl border px-4 py-3 text-left font-serif text-[17px] leading-snug transition-colors ${
                good || (done && o.right)
                  ? "border-[#D9C29A] bg-[#D9C29A] text-[#1C1917]"
                  : chosen
                    ? "border-[#9A4A3A] bg-[#3A2422] text-[#E8B7A8]"
                    : "border-[#3D3830] bg-[#211D1A] text-[#F5EFE0] active:bg-[#2E2822]"
              }`}
            >
              {o.text}
            </motion.button>
          );
        })}
      </div>
      {outOfTime ? (
        <div className="mt-4 text-center">
          <p className="font-serif text-[15px] italic text-[#E8B7A8]">Too slow for Mercury. Again!</p>
          <button
            type="button"
            onClick={() => {
              setPicked(null);
              setLeft(c.seconds ?? null);
              setRound((r) => r + 1);
            }}
            className="mt-3 min-h-11 rounded-full border border-[#C9A86A]/60 px-6 text-sm font-semibold text-[#D9C29A]"
          >
            Go again
          </button>
        </div>
      ) : (
        <Reply text={picked != null ? c.options[picked].reply : null} good={won} />
      )}
    </div>
  );
}

function VoiceMove({ c, done, onSolved }: { c: Extract<Challenge, { kind: "voice" }>; done: boolean; onSolved: () => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  const outfit = picked != null ? outfitById(c.options[picked].outfit) : null;
  return (
    <div>
      <Prompt setup={c.setup}>{c.prompt}</Prompt>
      <div className="space-y-2.5">
        {c.options.map((o, i) => (
          <button
            key={i}
            type="button"
            onClick={() => {
              setPicked(i);
              if (!done) {
                playRight();
                onSolved();
              }
            }}
            className={`min-h-14 w-full rounded-2xl border px-4 py-3 text-left font-serif text-[17px] leading-snug transition-colors ${
              picked === i ? "border-[#7FA9B8] bg-[#4F7F92] text-[#F5EFE0]" : "border-[#3D3830] bg-[#211D1A] text-[#F5EFE0] active:bg-[#2E2822]"
            }`}
          >
            {o.text}
          </button>
        ))}
      </div>
      <Reply text={outfit ? `That's ${outfit.name}: “${outfit.feel}” A start on your voice.` : null} good />
    </div>
  );
}

function OrderMove({ c, done, onSolved }: { c: Extract<Challenge, { kind: "order" }>; done: boolean; onSolved: () => void }) {
  const deck = useMemo(() => shuffled(c.words, seedOf(c.words.join("|"))), [c.words]);
  const [placed, setPlaced] = useState<string[]>(done ? [...c.words] : []);
  const [wrong, setWrong] = useState<string | null>(null);
  const [shake, setShake] = useState(0);

  function tap(w: string) {
    if (placed.includes(w) || placed.length === c.words.length) return;
    if (w === c.words[placed.length]) {
      const next = [...placed, w];
      setPlaced(next);
      setWrong(null);
      if (next.length === c.words.length) {
        playRight();
        if (!done) onSolved();
      }
    } else {
      playWrong();
      setWrong(w);
      setShake((n) => n + 1);
    }
  }

  return (
    <div>
      <Prompt>{c.prompt}</Prompt>
      <div className="flex min-h-14 items-center justify-center gap-1.5 rounded-2xl border border-dashed border-[#3D3830] px-3 py-2">
        {placed.length === 0 && <span className="text-[13px] italic text-[#6A6157]">mildest first…</span>}
        {placed.map((w, i) => (
          <motion.span
            key={w}
            layoutId={`order-${w}`}
            className="rounded-full px-3 py-1.5 font-serif text-[15px] text-[#1C1917]"
            style={{ background: `hsl(${38 - i * 12} 70% ${78 - i * 7}%)` }}
          >
            {w}
          </motion.span>
        ))}
      </div>
      <motion.div key={shake} animate={shake ? SHAKE : undefined} className="mt-4 flex flex-wrap justify-center gap-2.5">
        {deck
          .filter((w) => !placed.includes(w))
          .map((w) => (
            <motion.button
              key={w}
              layoutId={`order-${w}`}
              type="button"
              onClick={() => tap(w)}
              className={`min-h-12 rounded-full border px-5 font-serif text-[17px] ${
                wrong === w ? "border-[#9A4A3A] text-[#E8B7A8]" : "border-[#3D3830] bg-[#211D1A] text-[#F5EFE0]"
              }`}
            >
              {w}
            </motion.button>
          ))}
      </motion.div>
      <Reply
        text={
          placed.length === c.words.length
            ? `${c.words.join(", ")}: four steps of heat, and you can feel each one.`
            : wrong
              ? `Not yet: “${wrong}” is ${c.words.indexOf(wrong) > placed.length ? "stronger" : "milder"} than that.`
              : null
        }
        good={placed.length === c.words.length}
      />
    </div>
  );
}

function CutMove({ c, done, onSolved }: { c: Extract<Challenge, { kind: "cut" }>; done: boolean; onSolved: () => void }) {
  const [cut, setCut] = useState<Set<number>>(() => new Set(done ? c.tokens.flatMap((t, i) => (t.cut ? [i] : [])) : []));
  const [kept, setKept] = useState<number | null>(null);
  const need = c.tokens.filter((t) => t.cut).length;
  const finished = cut.size === need;

  function tap(i: number) {
    if (finished || cut.has(i)) return;
    if (c.tokens[i].cut) {
      const next = new Set(cut).add(i);
      setCut(next);
      setKept(null);
      if (next.size === need) {
        playRight();
        if (!done) onSolved();
      }
    } else {
      playWrong();
      setKept(i);
    }
  }

  return (
    <div>
      <Prompt>{c.prompt}</Prompt>
      <p className="flex flex-wrap justify-center gap-x-1 gap-y-2 rounded-2xl border border-[#3D3830] bg-[#211D1A] px-3 py-5">
        <AnimatePresence initial={false}>
          {c.tokens.map((t, i) =>
            cut.has(i) && finished ? null : (
              <motion.button
                key={i}
                layout
                type="button"
                onClick={() => tap(i)}
                exit={{ opacity: 0, scale: 0.6, width: 0 }}
                animate={kept === i ? SHAKE : undefined}
                className={`min-h-11 rounded-lg px-1.5 font-serif text-[19px] ${
                  cut.has(i) ? "text-[#6A6157] line-through decoration-[#C9A86A] decoration-2" : finished ? "text-[#D9C29A]" : "text-[#F5EFE0] active:bg-[#2E2822]"
                }`}
              >
                {t.text}
              </motion.button>
            )
          )}
        </AnimatePresence>
      </p>
      <Reply
        text={finished ? `“${afterCut(c.tokens)}” Same meaning, and stronger.` : kept != null ? "Saturn needs that one." : null}
        good={finished}
      />
    </div>
  );
}

/* ── Landing ───────────────────────────────────────────────── */

function Landing({ onGo }: { onGo: (go?: string) => void }) {
  const [today] = useState(() => localISODate(Date.now()));
  const ruler = rulerOf(today);
  const weekday = WEEKDAYS[ruler.day ?? 0];
  const [phase] = useState(() => moonPhase(Date.now()));
  useEffect(() => {
    // Landed counts as flown, even if they close the tab here.
    markFlown();
    playLevelUp();
  }, []);
  return (
    <div className="pt-6 text-center">
      <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#C9A86A]">You crossed it</p>
      <div className="mt-6 flex items-center justify-center gap-2">
        {FLIGHT.map((s, i) => {
          const p = planetById(s.planet);
          return (
            <motion.span
              key={s.planet}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.1 + i * 0.1, type: "spring", stiffness: 400, damping: 18 }}
              className="block rounded-full"
              title={p.name}
              style={{ width: 22, height: 22, background: orbBackground(orbById(p.orbs[0])), boxShadow: `0 0 12px ${orbById(p.orbs[0]).glow}` }}
            />
          );
        })}
      </div>
      <h2 className="mt-6 font-serif text-[1.8rem] font-bold italic leading-tight">The solar system of English is awake.</h2>
      <p className="mt-3 text-[15px] leading-relaxed text-[#B7AC9C]">
        Two more planets circle beyond Saturn, too faint to see yet. Keep flying, and you&apos;ll find them.
      </p>
      <div className="mt-7 rounded-2xl border border-[#3D3830] bg-[#1F1B18] px-5 py-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A89B86]">Today</p>
        <p className="mt-1 font-serif text-[19px] text-[#F5EFE0]">
          {weekday} is {planetsDay(ruler)}: <span className="text-[#D9C29A]">{ruler.power}</span>.
        </p>
        <p className="mt-1 text-[13px] text-[#8F8577]">Tonight&apos;s moon: {moonPhaseName(phase).toLowerCase()}.</p>
      </div>
      <button
        type="button"
        onClick={() => onGo("/today")}
        className="mt-7 min-h-12 w-full rounded-full bg-[#C9A86A] text-sm font-semibold text-[#1C1917] shadow-[0_6px_22px_rgba(201,168,106,0.35)] active:scale-[0.98]"
      >
        Begin today, with {ruler.id === "sun" || ruler.id === "moon" ? `the ${ruler.name.replace(/^The /, "")}` : ruler.name}
      </button>
      <button
        type="button"
        onClick={() => onGo("/dive")}
        className="mt-3 min-h-12 w-full rounded-full border border-[#C9A86A]/50 text-sm font-semibold text-[#D9C29A] active:scale-[0.98]"
      >
        Rate ten words, and play Jupiter&apos;s game
      </button>
      <button type="button" onClick={() => onGo()} className="mt-3 min-h-11 text-[13px] font-medium text-[#8F8577]">
        Look around first
      </button>
    </div>
  );
}
