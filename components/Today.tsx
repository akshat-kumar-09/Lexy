"use client";

import { Garment, LookFan } from "@/components/Garments";
import { LexyErrorNote } from "@/components/LexyErrorNote";
import { RateBar } from "@/components/RateBar";
import { MoonGlyph, StarStory, TodayRing } from "@/components/Sky";
import { checkRecall } from "@/lib/claude";
import { localISODate, orbBackground, orbById } from "@/lib/orbs";
import {
  VAAR,
  WEEKDAYS,
  dateAtNoon,
  lastNewMoon,
  moonPhase,
  nextNewMoon,
  moonPhaseName,
  nightOfMoon,
  planetById,
  planetInSentence,
  planetsDay,
  rulerOf,
  type Planet,
} from "@/lib/planets";
import { useLexicon, useOrbUsage } from "@/lib/store";
import {
  TODAY_STEPS,
  addDays,
  dareLevel,
  dareToTell,
  dareWord,
  isDone,
  makeDare,
  milestoneAt,
  namesForWeek,
  nextStep,
  pickRecall,
  starDays,
  streakOf,
  weekOf,
  type RecallItem,
  type TodayDay,
  type TodayStep,
} from "@/lib/today";
import { useToday } from "@/lib/todayStore";
import { OUTFITS, MAX_LAYERS, lookName, lookSentence, type OutfitId } from "@/lib/voice";
import { useVoice } from "@/lib/voiceStore";
import type { LexiconWord } from "@/lib/types";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The time, ticking each minute, so a new day begins at midnight without a reload. */
function useNow() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

const STEP_TITLES: Record<TodayStep, string> = {
  dress: "Get dressed",
  recall: "Bring words back",
  planet: "Today's planet",
  dare: "Take a dare",
  close: "Close the day",
};

/**
 * Today: one session a day, about ten minutes, the same shape every day. Get dressed, bring back
 * words you kept, visit the planet that rules the day, take its dare out into the world, and
 * close with a star. Tomorrow opens by asking what happened.
 */
export function Today() {
  const now = useNow();
  const date = now == null ? null : localISODate(now);
  const days = useToday((s) => s.days);
  const memos = useToday((s) => s.recall);
  const begin = useToday((s) => s.begin);
  const refreshRecall = useToday((s) => s.refreshRecall);
  const done = useToday((s) => s.done);
  const words = useLexicon((s) => s.words);
  const lookDate = useVoice((s) => s.lookDate);
  const look = useVoice((s) => s.look);
  const visits = useOrbUsage((s) => s.visits);

  const wordList = useMemo(() => Object.values(words), [words]);
  const day = date ? days.find((d) => d.date === date) : undefined;

  // A new day begins with the words that come back today.
  useEffect(() => {
    if (!date) return;
    if (!day) begin(date, pickRecall(wordList, memos, date));
    else if (!day.recall.length && !isDone(day, "recall")) {
      const recall = pickRecall(wordList, memos, date);
      if (recall.length) refreshRecall(date, recall);
    }
  }, [date, day, wordList, memos, begin, refreshRecall]);

  // Steps that tick themselves off: dressed in Your voice today, or been to the day's planet.
  useEffect(() => {
    if (!date || !day) return;
    if (!isDone(day, "dress") && lookDate === date && look.length) done(date, "dress");
    const p = planetById(day.planet);
    if (!isDone(day, "planet") && p.id !== "sun") {
      const been = p.orbs.some((id) => {
        const at = visits[id]?.at;
        return at != null && localISODate(at) === date;
      });
      if (been) done(date, "planet");
    }
  }, [date, day, lookDate, look, visits, done]);

  const [open, setOpen] = useState<TodayStep | null>(null);
  // Once the day is closed, its star (and a glimpse of tomorrow) stays in view.
  const current = nextStep(day) ?? (day?.finishedAt ? "close" : null);
  const shown = open ?? current;

  if (!date || !now || !day) {
    return <div className="mx-auto min-h-[60vh] max-w-xl" aria-busy />;
  }

  const p = rulerOf(date);
  return (
    <div className="mx-auto max-w-xl space-y-4 pb-16">
      <TodayHeader date={date} now={now} day={day} days={days} planet={p} />
      <MoonIntention now={now} />
      <TellYesterday days={days} date={date} />

      <ol className="space-y-3">
        {TODAY_STEPS.map((step, i) => (
          <StepCard
            key={step}
            n={i + 1}
            step={step}
            day={day}
            open={shown === step}
            onOpen={() => setOpen(shown === step ? null : step)}
          >
            {step === "dress" && <Dress date={date} />}
            {step === "recall" && <Recall date={date} day={day} words={words} onDone={() => setOpen(null)} />}
            {step === "planet" && <PlanetStep date={date} day={day} planet={p} wordList={wordList} days={days} onDone={() => setOpen(null)} />}
            {step === "dare" && <DareStep date={date} day={day} days={days} wordList={wordList} words={words} onDone={() => setOpen(null)} />}
            {step === "close" && <Close date={date} day={day} days={days} />}
          </StepCard>
        ))}
      </ol>

      <WeekStrip date={date} days={days} />
      <ExcitementLine days={days} />
      <YourStars days={days} />
    </div>
  );
}

// ── The top of the page ───────────────────────────────────────

function TodayHeader({ date, now, day, days, planet }: { date: string; now: number; day: TodayDay; days: TodayDay[]; planet: Planet }) {
  const wd = dateAtNoon(date).getDay();
  const streak = streakOf(days, date);
  const phase = moonPhase(now);
  const stars = starDays(days).length;
  return (
    <header className="pt-1 text-center">
      <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#8B7355]">
        {WEEKDAYS[wd]} · {VAAR[wd]}
      </p>
      <div className="mx-auto mt-3 w-fit">
        <TodayRing day={day} date={date} size={76} />
      </div>
      <h1 className="mt-3 font-serif text-[1.9rem] leading-tight text-[#1C1917]">{capital(planetsDay(planet))}</h1>
      <p className="mx-auto mt-1 max-w-sm font-serif text-[15px] italic leading-snug text-[#8B7355]">
        {capital(planet.title)}. {planet.goat}
      </p>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[12px] text-[#6A6360]">
        <span>
          {streak.nights > 0
            ? `${streak.nights} ${streak.nights === 1 ? "night" : "nights"} running${streak.cloudy ? ` · ${streak.cloudy} cloudy` : ""}`
            : stars > 0
              ? "A new run starts tonight"
              : "Your first star is waiting"}
        </span>
        <span className="flex items-center gap-1.5">
          <MoonGlyph phase={phase} size={14} />
          {moonPhaseName(phase)} · night {nightOfMoon(now)} of this moon
        </span>
      </div>
    </header>
  );
}

/** What they want to be able to say by the next new moon: asked once a moon, kept all month. */
function MoonIntention({ now }: { now: number }) {
  const cycle = localISODate(lastNewMoon(now));
  const intention = useToday((s) => s.intentions.find((i) => i.cycle === cycle));
  const intend = useToday((s) => s.intend);
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState(false);
  const [later, setLater] = useState(false);
  const night = nightOfMoon(now);

  if (intention && !editing) {
    const full = night >= 14 && night <= 16;
    return (
      <p className="rounded-2xl border border-[#EDE8E0] bg-[#FBF8F2] px-4 py-3 text-center font-serif text-[14px] italic leading-snug text-[#6A6360]">
        {full ? "Full moon, halfway. " : ""}This moon, you want to be able to say: “{intention.text}”{" "}
        <button
          type="button"
          onClick={() => {
            setDraft(intention.text);
            setEditing(true);
          }}
          className="not-italic text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8B7355] underline-offset-2 hover:underline"
        >
          Change
        </button>
      </p>
    );
  }
  if (later && !editing) return null;
  // Late in a moon, wait for the new one rather than ask about the few nights left.
  if (night >= 25 && !editing) {
    const next = new Date(nextNewMoon(now)).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
    return (
      <p className="rounded-2xl border border-[#EDE8E0] bg-[#FBF8F2] px-4 py-3 text-center font-serif text-[14px] italic leading-snug text-[#6A6360]">
        A new moon rises on {next}. Then Lexy will ask what you want to be able to say by the one after.
      </p>
    );
  }
  return (
    <section className="rounded-2xl border border-[#A8875C]/30 bg-[#FFFDF8] p-4">
      <p className="font-serif text-[16px] leading-snug text-[#1C1917]">
        {night <= 3 ? "A new moon." : "This moon has no intention yet."} What do you want to be able to say by the next new
        moon, {new Date(nextNewMoon(now)).toLocaleDateString(undefined, { day: "numeric", month: "long" })}?
      </p>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          intend(cycle, draft);
          setEditing(false);
        }}
      >
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={200}
          placeholder="e.g. what I want to be known for, in one line"
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-[#EDE8E0] bg-white px-3 text-[14px] outline-none focus:border-[#8B7355]"
        />
        <button type="submit" disabled={!draft.trim()} className="min-h-11 rounded-xl bg-[#1C1917] px-4 text-[13px] font-semibold text-[#F5EFE0] disabled:opacity-40">
          Keep
        </button>
      </form>
      {!editing && (
        <button type="button" onClick={() => setLater(true)} className="mt-2 text-[12px] text-[#B0A898] hover:text-[#8B7355]">
          Not now
        </button>
      )}
    </section>
  );
}

/** The day opens with yesterday's dare: did you, and what happened? That story is the star. */
function TellYesterday({ days, date }: { days: TodayDay[]; date: string }) {
  const tell = useToday((s) => s.tell);
  const pending = dareToTell(days, date);
  const [writing, setWriting] = useState(false);
  const [story, setStory] = useState("");
  if (!pending?.dare) return null;
  const p = planetById(pending.dare.planet);
  const when = addDays(date, -1) === pending.date ? "Yesterday" : `On ${WEEKDAYS[dateAtNoon(pending.date).getDay()]}`;
  return (
    <section className="rounded-2xl border border-[#C9A35B]/50 bg-gradient-to-b from-[#FFF9EA] to-[#FFFDF8] p-4 shadow-[0_6px_24px_rgba(201,163,91,0.14)]">
      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8B7355]">
        {p.glyph} {when}, {planetInSentence(p)} dared you
      </p>
      <p className="mt-1.5 font-serif text-[17px] leading-snug text-[#1C1917]">{pending.dare.text}</p>
      {!writing ? (
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={() => setWriting(true)} className="min-h-11 flex-1 rounded-xl bg-[#1C1917] text-[14px] font-semibold text-[#F5EFE0]">
            I did
          </button>
          <button
            type="button"
            onClick={() => tell(pending.date, false)}
            className="min-h-11 flex-1 rounded-xl border border-[#EDE8E0] bg-white text-[14px] font-medium text-[#6A6360]"
          >
            Not this time
          </button>
        </div>
      ) : (
        <form
          className="mt-3 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            tell(pending.date, true, story);
          }}
        >
          <label className="block text-[13px] text-[#6A6360]" htmlFor="today-story">
            What happened, in a line? It becomes that day&apos;s star.
          </label>
          <textarea
            id="today-story"
            value={story}
            onChange={(e) => setStory(e.target.value)}
            maxLength={280}
            rows={2}
            autoFocus
            placeholder="Told my landlord no. He agreed."
            className="w-full rounded-xl border border-[#EDE8E0] bg-white p-3 font-serif text-[15px] leading-snug outline-none focus:border-[#8B7355]"
          />
          <button type="submit" className="min-h-11 w-full rounded-xl bg-[#1C1917] text-[14px] font-semibold text-[#F5EFE0]">
            {story.trim() ? "Keep it in the sky" : "I did, no story"}
          </button>
        </form>
      )}
    </section>
  );
}

// ── The five steps ────────────────────────────────────────────

const STEP_PLANET: Record<TodayStep, (day: TodayDay) => string> = {
  dress: () => "♁",
  recall: () => "☉",
  planet: (d) => planetById(d.planet).glyph,
  dare: (d) => planetById(d.planet).glyph,
  close: () => "✦",
};

function StepCard({
  n,
  step,
  day,
  open,
  onOpen,
  children,
}: {
  n: number;
  step: TodayStep;
  day: TodayDay;
  open: boolean;
  onOpen: () => void;
  children: ReactNode;
}) {
  const finished = isDone(day, step);
  return (
    <li
      className={`overflow-hidden rounded-2xl border bg-white transition ${
        open ? "border-[#A8875C]/45 shadow-[0_8px_28px_rgba(139,115,85,0.12)]" : "border-[#EDE8E0]"
      }`}
    >
      <button type="button" onClick={onOpen} aria-expanded={open} className="flex min-h-14 w-full items-center gap-3 px-4 text-left">
        <span
          aria-hidden
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-serif text-[15px] ${
            finished ? "bg-[#C9A35B] text-white" : "border border-[#D9CFBF] text-[#8B7355]"
          }`}
        >
          {finished ? "✓" : STEP_PLANET[step](day)}
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block font-serif text-[16px] ${finished && !open ? "text-[#8B7355]" : "text-[#1C1917]"}`}>
            {n}. {STEP_TITLES[step]}
          </span>
          {!open && <StepSummary step={step} day={day} />}
        </span>
        <span aria-hidden className={`text-[#B0A898] transition ${open ? "rotate-180" : ""}`}>
          ⌄
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            <div className="border-t border-[#F3EEE6] px-4 pb-4 pt-3">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

function StepSummary({ step, day }: { step: TodayStep; day: TodayDay }) {
  const look = useVoice((s) => s.look);
  const p = planetById(day.planet);
  let text = "";
  if (!isDone(day, step)) {
    text =
      step === "dress"
        ? "Earth: pick today's look"
        : step === "recall"
          ? `${day.recall.length || "No"} ${day.recall.length === 1 ? "word" : "words"} coming back`
          : step === "planet"
            ? `${p.name}, ${p.title}`
            : step === "dare"
              ? `${p.name} has one for you`
              : "How much do you want tomorrow?";
  } else {
    text =
      step === "dress"
        ? look.length
          ? lookName(look)
          : "Dressed"
        : step === "recall"
          ? day.recall.map((r) => r.word).join(", ") || "Done"
          : step === "planet"
            ? `Been to ${planetInSentence(p)}`
            : step === "dare"
              ? day.dare?.accepted
                ? "You're in"
                : "Not today"
              : "A star is in your sky";
  }
  return <span className="block truncate text-[12px] text-[#8B7355]">{text}</span>;
}

/** Earth: today's look, from Your voice. */
function Dress({ date }: { date: string }) {
  const look = useVoice((s) => s.look);
  const lookDate = useVoice((s) => s.lookDate);
  const wearLook = useVoice((s) => s.wear);
  const recordVisit = useOrbUsage((s) => s.recordVisit);
  // Getting dressed here is time spent in Your voice, too.
  const wear = (l: OutfitId[], d: string) => {
    wearLook(l, d);
    recordVisit("voice");
  };
  const dressed = lookDate === date && look.length > 0;
  const [picking, setPicking] = useState(!look.length);
  const [pick, setPick] = useState<OutfitId[]>([]);

  if (dressed && !picking) {
    return (
      <div className="flex items-center gap-4">
        <LookFan look={look} size={46} />
        <div className="min-w-0">
          <p className="font-serif text-[15px] leading-snug text-[#1C1917]">{lookSentence(look)}</p>
          <button
            type="button"
            onClick={() => {
              setPick([]);
              setPicking(true);
            }}
            className="mt-1 min-h-9 text-[12px] font-semibold uppercase tracking-[0.1em] text-[#8B7355]"
          >
            Change
          </button>
        </div>
      </div>
    );
  }

  const toggle = (id: OutfitId) =>
    setPick((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= MAX_LAYERS ? cur : [...cur, id]));

  return (
    <div className="space-y-3">
      <p className="text-[13px] leading-snug text-[#6A6360]">
        Earth is where you stand: your own voice. What are you wearing today? Tap up to three to layer them, the first underneath.
      </p>
      {look.length > 0 && !pick.length && (
        <button
          type="button"
          onClick={() => {
            wear(look, date);
            setPicking(false);
          }}
          className="flex w-full items-center gap-3 rounded-xl border border-[#EDE8E0] bg-[#FBF8F2] p-3 text-left"
        >
          <LookFan look={look} size={34} />
          <span className="min-w-0">
            <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8B7355]">Same as last time</span>
            <span className="block truncate font-serif text-[15px] text-[#1C1917]">{lookName(look)}</span>
          </span>
        </button>
      )}
      <div className="grid grid-cols-5 gap-1.5">
        {OUTFITS.map((o) => {
          const at = pick.indexOf(o.id);
          return (
            <button
              key={o.id}
              type="button"
              onClick={() => toggle(o.id)}
              aria-pressed={at >= 0}
              aria-label={`${o.name}${at >= 0 ? `, layer ${at + 1}` : ""}`}
              className={`relative flex flex-col items-center rounded-xl border px-1 pb-1.5 pt-2 transition ${
                at >= 0 ? "border-[#8B7355] bg-[#FBF6EC]" : "border-[#EDE8E0] bg-white"
              }`}
            >
              <Garment id={o.id} size={44} />
              <span className="mt-1 text-[10.5px] leading-tight text-[#6A6360]">{o.name}</span>
              {at >= 0 && (
                <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#8B7355] text-[9px] font-bold text-white">
                  {at + 1}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {pick.length > 0 && (
        <div className="space-y-2">
          <p className="font-serif text-[14px] italic text-[#6A6360]">{lookSentence(pick)}</p>
          <button
            type="button"
            onClick={() => {
              wear(pick, date);
              setPicking(false);
            }}
            className="min-h-11 w-full rounded-xl bg-[#1C1917] text-[14px] font-semibold text-[#F5EFE0]"
          >
            Wear this
          </button>
        </div>
      )}
      <Link href="/voice" className="block text-[12px] text-[#8B7355] underline-offset-2 hover:underline">
        Not sure which is you? Hold up the mirror in Your voice →
      </Link>
    </div>
  );
}

const VERDICT: Record<NonNullable<RecallItem["verdict"]>, { label: string; tone: string }> = {
  fits: { label: "It fits", tone: "bg-[#E8F0E4] text-[#3F6B3A]" },
  close: { label: "Nearly", tone: "bg-[#FBF1DC] text-[#8A6420]" },
  off: { label: "Not quite", tone: "bg-[#F8E5DF] text-[#8E3B26]" },
};

/** Words they kept come back, the ones they love most soonest, to be used in a sentence of their own. */
function Recall({
  date,
  day,
  words,
  onDone,
}: {
  date: string;
  day: TodayDay;
  words: Record<string, LexiconWord>;
  onDone: () => void;
}) {
  const setSentence = useToday((s) => s.setSentence);
  const checked = useToday((s) => s.checked);
  const [reveal, setReveal] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const finished = isDone(day, "recall");

  if (!day.recall.length) {
    return (
      <div className="space-y-3">
        <p className="text-[13px] leading-snug text-[#6A6360]">
          No words to bring back yet. The words you keep and rate come back here, the ones you love most soonest.
        </p>
        <button
          type="button"
          onClick={() => {
            checked(date, [], {});
            onDone();
          }}
          className="min-h-11 w-full rounded-xl border border-[#EDE8E0] text-[14px] font-medium text-[#1C1917]"
        >
          Next
        </button>
      </div>
    );
  }

  const ratings = Object.fromEntries(day.recall.map((r) => [r.word.toLowerCase(), words[r.word.toLowerCase()]?.rating ?? 7]));
  const written = day.recall.filter((r) => r.sentence.trim()).length;

  async function check() {
    setBusy(true);
    setError(null);
    try {
      const items = await checkRecall(
        day.recall.map((r) => {
          const w = words[r.word.toLowerCase()];
          return { word: r.word, sentence: r.sentence, definition: w?.lexy_definition || w?.definition || "", rating: w?.rating ?? 7 };
        })
      );
      checked(date, items, ratings);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lexy couldn't check those just now.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-[13px] leading-snug text-[#6A6360]">
        Words you kept, back again. Try to remember what each means, then use it in a sentence of your own.
      </p>
      {day.recall.map((r) => {
        const w = words[r.word.toLowerCase()];
        const v = r.verdict ? VERDICT[r.verdict] : null;
        return (
          <div key={r.word} className="rounded-xl border border-[#EDE8E0] bg-[#FDFBF7] p-3">
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-serif text-[22px] leading-tight text-[#1C1917]">{r.word}</p>
              {w && <span className="shrink-0 text-[11px] text-[#8B7355]">you rated it {w.rating}</span>}
            </div>
            {w && (
              <button
                type="button"
                onClick={() => setReveal((s) => ({ ...s, [r.word]: !s[r.word] }))}
                className="mt-0.5 min-h-8 text-left text-[12px] text-[#8B7355]"
              >
                {reveal[r.word] ? w.lexy_definition || w.definition : "What does it mean? Tap to check"}
              </button>
            )}
            <textarea
              value={r.sentence}
              onChange={(e) => setSentence(date, r.word, e.target.value)}
              readOnly={finished}
              rows={2}
              maxLength={600}
              aria-label={`A sentence with ${r.word}`}
              placeholder={`A sentence of your own with “${r.word}”`}
              className="mt-2 w-full rounded-lg border border-[#EDE8E0] bg-white p-2.5 font-serif text-[15px] leading-snug outline-none focus:border-[#8B7355] read-only:bg-transparent"
            />
            {v && (
              <p className="mt-2 text-[13px] leading-snug text-[#4A4340]">
                <span className={`mr-2 rounded-full px-2 py-0.5 text-[11px] font-semibold ${v.tone}`}>{v.label}</span>
                {r.note}
              </p>
            )}
          </div>
        );
      })}
      {error && <LexyErrorNote message={error} />}
      {!finished ? (
        <div className="space-y-2">
          <button
            type="button"
            disabled={busy || written === 0}
            onClick={() => void check()}
            className="min-h-11 w-full rounded-xl bg-[#1C1917] text-[14px] font-semibold text-[#F5EFE0] disabled:opacity-40"
          >
            {busy ? "Lexy is reading…" : "Check with Lexy"}
          </button>
          {(error || written === 0) && (
            <button
              type="button"
              onClick={() => checked(date, day.recall, ratings)}
              className="min-h-10 w-full text-[13px] text-[#8B7355]"
            >
              {written === 0 ? "Skip for today" : "Keep going without the check"}
            </button>
          )}
        </div>
      ) : (
        <button type="button" onClick={onDone} className="min-h-11 w-full rounded-xl border border-[#EDE8E0] text-[14px] font-medium text-[#1C1917]">
          Next
        </button>
      )}
    </div>
  );
}

/** The planet that rules the day: who it is, and where it sends you. On Sunday, the Sun names the week. */
function PlanetStep({
  date,
  day,
  planet,
  wordList,
  days,
  onDone,
}: {
  date: string;
  day: TodayDay;
  planet: Planet;
  wordList: LexiconWord[];
  days: TodayDay[];
  onDone: () => void;
}) {
  const done = useToday((s) => s.done);
  const nameWeek = useToday((s) => s.nameWeek);
  const names = useToday((s) => s.names);
  const orb = orbById(planet.orbs[0]);
  const week = weekOf(date);
  const finished = isDone(day, "planet");

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-4">
        <span
          aria-hidden
          className="mt-1 h-14 w-14 shrink-0 rounded-full shadow-[0_6px_16px_rgba(28,25,23,0.18)]"
          style={{ background: orbBackground(orb) }}
        />
        <div className="min-w-0">
          <p className="font-serif text-[20px] leading-tight text-[#1C1917]">
            {planet.glyph} {planet.name} <span className="text-[14px] italic text-[#8B7355]">· {planet.graha}, {planet.title}</span>
          </p>
          <p className="mt-1 text-[14px] leading-snug text-[#4A4340]">{planet.goat}</p>
        </div>
      </div>
      <p className="rounded-xl bg-[#FBF8F2] px-3 py-2.5 font-serif text-[14px] italic leading-snug text-[#6A6360]">{planet.truth}</p>
      <p className="text-[12px] text-[#8B7355]">How it coaches: {planet.voice}</p>

      {planet.id === "sun" ? (
        <SundayNaming week={week} days={days} wordList={wordList} current={names[week]} onName={(n) => {
          nameWeek(week, n);
          done(date, "planet");
          onDone();
        }} />
      ) : planet.id === "moon" ? (
        <div className="grid gap-2 sm:grid-cols-2">
          <Link href="/scribble" className="flex min-h-12 items-center justify-between rounded-xl bg-[#1C1917] px-4 text-[14px] font-semibold text-[#F5EFE0]">
            Pour it out: Scribble <span aria-hidden>→</span>
          </Link>
          <Link href="/articulate" className="flex min-h-12 items-center justify-between rounded-xl bg-[#1C1917] px-4 text-[14px] font-semibold text-[#F5EFE0]">
            Name a feeling <span aria-hidden>→</span>
          </Link>
        </div>
      ) : (
        <Link href={orb.href} className="flex min-h-12 items-center justify-between rounded-xl bg-[#1C1917] px-4 text-[14px] font-semibold text-[#F5EFE0]">
          Go to {planet.name}: {orb.label} <span aria-hidden>→</span>
        </Link>
      )}

      {planet.id !== "sun" &&
        (finished ? (
          <button type="button" onClick={onDone} className="min-h-11 w-full rounded-xl border border-[#EDE8E0] text-[14px] font-medium text-[#1C1917]">
            Next
          </button>
        ) : (
          <p className="text-center text-[12px] text-[#B0A898]">
            It ticks itself off once you&apos;ve been.{" "}
            <button type="button" onClick={() => done(date, "planet")} className="font-semibold text-[#8B7355]">
              Mark it done
            </button>
          </p>
        ))}
    </div>
  );
}

/** Sunday: the week's stars join into a constellation, named after a word they love. */
function SundayNaming({
  week,
  days,
  wordList,
  current,
  onName,
}: {
  week: string;
  days: TodayDay[];
  wordList: LexiconWord[];
  current?: string;
  onName: (name: string) => void;
}) {
  const options = namesForWeek(week, days, wordList);
  const [own, setOwn] = useState("");
  return (
    <div className="space-y-3">
      <p className="text-[14px] leading-snug text-[#4A4340]">
        This week&apos;s stars join into a constellation. Name it after a word you love: it will hang in your sky.
      </p>
      {current && <p className="font-serif text-[15px] italic text-[#8B7355]">Named: {current}</p>}
      {options.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {options.map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => onName(w)}
              className={`min-h-10 rounded-full border px-4 font-serif text-[15px] ${
                current === w ? "border-[#8B7355] bg-[#FBF6EC]" : "border-[#EDE8E0] bg-white"
              }`}
            >
              {w}
            </button>
          ))}
        </div>
      )}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (own.trim()) onName(own.trim());
        }}
      >
        <input
          value={own}
          onChange={(e) => setOwn(e.target.value)}
          maxLength={40}
          placeholder={options.length ? "Or a word of your own" : "A word you love"}
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-[#EDE8E0] bg-white px-3 font-serif text-[15px] outline-none focus:border-[#8B7355]"
        />
        <button type="submit" disabled={!own.trim()} className="min-h-11 rounded-xl bg-[#1C1917] px-4 text-[13px] font-semibold text-[#F5EFE0] disabled:opacity-40">
          Name it
        </button>
      </form>
      <Link href="/lexicon" className="block text-[12px] text-[#8B7355] underline-offset-2 hover:underline">
        Visit your words in My Lexy →
      </Link>
    </div>
  );
}

/** The day's planet dares them to do something out in the world, with a word they love to take along. */
function DareStep({
  date,
  day,
  days,
  wordList,
  words,
  onDone,
}: {
  date: string;
  day: TodayDay;
  days: TodayDay[];
  wordList: LexiconWord[];
  words: Record<string, LexiconWord>;
  onDone: () => void;
}) {
  const setDare = useToday((s) => s.setDare);
  const p = planetById(day.planet);
  const offer = useMemo(() => {
    if (day.dare) return day.dare;
    const level = dareLevel(days, p.id, date);
    const w = dareWord(wordList, day.recall.map((r) => r.word), days, date);
    return makeDare(p.id, level, w?.word);
  }, [day.dare, day.recall, days, p.id, date, wordList]);
  const word = offer.word ? words[offer.word.toLowerCase()] : undefined;
  const finished = isDone(day, "dare");

  return (
    <div className="space-y-3">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8B7355]">
        {p.glyph} {capital(planetInSentence(p))} dares you · {["a first dare", "a bigger one", "the full dare"][offer.level]}
      </p>
      <p className="font-serif text-[20px] leading-snug text-[#1C1917]">{offer.text}</p>
      {offer.word && (
        <p className="text-[13px] leading-snug text-[#6A6360]">
          Take “<span className="font-serif text-[15px] text-[#1C1917]">{offer.word}</span>” with you
          {word ? `: you rated it ${word.rating}.` : "."}
        </p>
      )}
      {!finished ? (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setDare(date, { ...offer, accepted: true });
              onDone();
            }}
            className="min-h-11 flex-1 rounded-xl bg-[#1C1917] text-[14px] font-semibold text-[#F5EFE0]"
          >
            I&apos;m in
          </button>
          <button
            type="button"
            onClick={() => {
              setDare(date, { ...offer, accepted: false });
              onDone();
            }}
            className="min-h-11 flex-1 rounded-xl border border-[#EDE8E0] text-[14px] font-medium text-[#6A6360]"
          >
            Not today
          </button>
        </div>
      ) : (
        <p className="text-[13px] text-[#8B7355]">
          {day.dare?.accepted ? "You're in. Tomorrow, Lexy will ask what happened." : "Not today. There's always next week."}
        </p>
      )}
    </div>
  );
}

const MILESTONE_LINES: Record<number, string> = {
  3: "Three stars. You've started something.",
  7: "Seven stars: a whole week, and your first constellation is in the sky.",
  14: "Fourteen stars. Two constellations, and a habit with a pulse.",
  30: "Thirty stars: a whole moon. Look back at night one, and at you now.",
  60: "Sixty stars. Two moons of you, in words.",
  100: "A hundred stars. A sky of your own.",
};

/** How much do they want tomorrow's Lexy? Then the star lands. */
function Close({ date, day, days }: { date: string; day: TodayDay; days: TodayDay[] }) {
  const finish = useToday((s) => s.finish);
  const stars = starDays(days);
  const count = stars.length;
  const milestone = day.finishedAt ? milestoneAt(count) : null;
  const tomorrow = rulerOf(addDays(date, 1));
  const streak = streakOf(days, date);

  return (
    <div className="space-y-4">
      {!day.finishedAt && (
        <p className="text-[13px] leading-snug text-[#6A6360]">
          One tap to close the day. Lexy never asks why. This line, night after night, is how we&apos;ll know it&apos;s working.
        </p>
      )}
      <RateBar
        value={day.excitement ?? null}
        onCommit={(v) => finish(date, v)}
        size="compact"
        label="How much do you want tomorrow's Lexy?"
        hint="Slide, and let go"
        ends={["1 · not much", "can't wait · 10"]}
        favourites={false}
      />
      <AnimatePresence>
        {day.finishedAt && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-3 rounded-2xl bg-gradient-to-b from-[#FFF8E6] to-[#FFFDF8] p-4 text-center"
          >
            <motion.svg
              aria-hidden
              width="56"
              height="56"
              viewBox="-14 -14 28 28"
              className="mx-auto"
              initial={{ scale: 0, rotate: -90 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 140, damping: 11 }}
              style={{ filter: "drop-shadow(0 0 8px rgba(214,180,110,0.8))" }}
            >
              <path d="M0 -12L2.9 -2.9L12 0L2.9 2.9L0 12L-2.9 2.9L-12 0L-2.9 -2.9Z" fill="#C9A35B" />
            </motion.svg>
            <p className="font-serif text-[18px] leading-snug text-[#1C1917]">
              A star for {WEEKDAYS[dateAtNoon(date).getDay()]} is in your sky.
            </p>
            {milestone && <p className="font-serif text-[15px] italic text-[#8B7355]">{MILESTONE_LINES[milestone]}</p>}
            <p className="text-[12px] text-[#6A6360]">
              {count} {count === 1 ? "star" : "stars"} so far
              {streak.nights > 1 ? ` · ${streak.nights} nights running` : ""}
            </p>
            <p className="text-[13px] text-[#4A4340]">
              Tomorrow is {WEEKDAYS[dateAtNoon(addDays(date, 1)).getDay()]}: {tomorrow.glyph} {planetInSentence(tomorrow)}, {tomorrow.title}.
            </p>
            <Link href="/" className="inline-flex min-h-11 items-center rounded-full border border-[#A8875C]/45 px-5 text-[13px] font-semibold text-[#5E4626]">
              See your sky
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── The week, the line, the stars ─────────────────────────────

/** This week, Monday to Sunday, each day under its planet. */
function WeekStrip({ date, days }: { date: string; days: TodayDay[] }) {
  const week = weekOf(date);
  return (
    <section aria-label="This week" className="rounded-2xl border border-[#EDE8E0] bg-white px-2 py-3">
      <ol className="grid grid-cols-7">
        {Array.from({ length: 7 }, (_, i) => {
          const d = addDays(week, i);
          const p = rulerOf(d);
          const rec = days.find((x) => x.date === d);
          const star = Boolean(rec?.finishedAt);
          const isToday = d === date;
          const past = d < date;
          return (
            <li key={d} className="flex flex-col items-center gap-1">
              <span className={`text-[10px] font-semibold uppercase tracking-[0.08em] ${isToday ? "text-[#1C1917]" : "text-[#B0A898]"}`}>
                {WEEKDAYS[dateAtNoon(d).getDay()].slice(0, 3)}
              </span>
              <span
                aria-label={`${WEEKDAYS[dateAtNoon(d).getDay()]}, ${planetsDay(p)}${star ? ", star" : ""}`}
                className={`flex h-9 w-9 items-center justify-center rounded-full font-serif text-[16px] ${
                  star
                    ? "bg-[#C9A35B] text-white shadow-[0_0_10px_rgba(201,163,91,0.55)]"
                    : isToday
                      ? "border-2 border-[#A8875C] text-[#5E4626]"
                      : past
                        ? "border border-dashed border-[#D9CFBF] text-[#C8BFB0]"
                        : "border border-[#EDE8E0] text-[#8B7355]"
                }`}
              >
                {star ? "✦" : p.glyph}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** How much they wanted tomorrow, night by night: the line that says whether Lexy is working. */
function ExcitementLine({ days }: { days: TodayDay[] }) {
  const points = starDays(days)
    .filter((d) => d.excitement != null)
    .slice(-30);
  if (points.length < 2) return null;
  const W = 300;
  const H = 64;
  const x = (i: number) => (i / (points.length - 1)) * (W - 12) + 6;
  const y = (v: number) => H - 6 - ((v - 1) / 9) * (H - 12);
  const path = points.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(d.excitement!).toFixed(1)}`).join("");
  const last = points[points.length - 1].excitement!;
  const first = points[0].excitement!;
  return (
    <section className="rounded-2xl border border-[#EDE8E0] bg-white p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-serif text-[15px] text-[#1C1917]">How much you wanted tomorrow</h2>
        <span className="text-[12px] text-[#8B7355]">
          {first} → {last}
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 h-16 w-full" aria-label={`From ${first} to ${last} over ${points.length} nights`}>
        <line x1={6} x2={W - 6} y1={y(5.5)} y2={y(5.5)} stroke="#EDE8E0" strokeDasharray="2 4" />
        <path d={path} fill="none" stroke="#A8875C" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {points.map((d, i) => (
          <circle key={d.date} cx={x(i)} cy={y(d.excitement!)} r={2.6} fill="#C9A35B" />
        ))}
      </svg>
    </section>
  );
}

/** The stars that hold a story, newest first. */
function YourStars({ days }: { days: TodayDay[] }) {
  const told = starDays(days)
    .filter((d) => d.story || d.dare?.accepted)
    .reverse()
    .slice(0, 12);
  if (!told.length) return null;
  return (
    <section className="space-y-2">
      <h2 className="px-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8B7355]">Your stars</h2>
      <ul className="space-y-2">
        {told.map((d) => (
          <li key={d.date} className="rounded-2xl border border-[#EDE8E0] bg-white p-4">
            <StarStory day={d} />
          </li>
        ))}
      </ul>
    </section>
  );
}
