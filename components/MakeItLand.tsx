"use client";

import { LexyErrorNote } from "@/components/LexyErrorNote";
import { readSituation, scoreRep } from "@/lib/claude";
import {
  LAND_CHANGE_LABELS,
  LAND_CHANGES,
  LAND_WHERE,
  LAND_WHERE_LABELS,
  LANDS_READY,
  bestLands,
  situationTitle,
  type LandChange,
  type LandFlagKind,
  type LandRep,
  type LandSituation,
  type LandWhere,
} from "@/lib/land";
import { useLand } from "@/lib/landStore";
import { useOrbUsage } from "@/lib/store";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

const label = "text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8B7355]";
const card = "rounded-2xl border border-[#EDE8E0] bg-white p-5 shadow-sm sm:p-6";
const field =
  "w-full rounded-xl border border-[#EDE8E0] bg-[#FDFBF7] p-4 text-[16px] leading-relaxed text-[#1C1917] outline-none ring-[#8B7355]/15 placeholder:text-[#C8BFB0] focus:border-[#8B7355] focus:ring-4 disabled:opacity-60";
const primary =
  "w-full rounded-full bg-[#1C1917] py-3.5 text-sm font-semibold text-[#F5EFE0] transition hover:bg-[#2C2920] disabled:opacity-40";

const MAX_POUR = 8000;
const MAX_REP = 3000;

type View = { kind: "list" } | { kind: "new" } | { kind: "situation"; id: string };

/**
 * Make it land: you know it in your head; it has to reach someone. Pour it out with who it's
 * for, and Lexy shows the core of it, what they'll hear, your own best lines and the moves that
 * will reach them. Then you practise — your words, scored — until it lands. Lexy never writes
 * the message.
 */
export function MakeItLand() {
  const situations = useLand((s) => s.situations);
  const [mounted, setMounted] = useState(false);
  const [view, setView] = useState<View>({ kind: "list" });

  // Situations live in this browser's storage, so draw nothing until it has been read.
  useEffect(() => setMounted(true), []);

  const open = view.kind === "situation" ? situations.find((s) => s.id === view.id) : undefined;
  const showNew = view.kind === "new" || (view.kind === "list" && situations.length === 0);

  return (
    <div className="mx-auto max-w-3xl space-y-10 pb-10 lg:max-w-4xl">
      <header className="space-y-2">
        <p className={label}>Make it land</p>
        <h1 className="font-serif text-2xl italic leading-[1.15] tracking-tight text-[#1C1917] sm:text-3xl md:text-4xl">
          Say it so it lands.
        </h1>
        <p className="max-w-xl text-[13px] leading-relaxed text-[#6A6360]">
          Pour out what&apos;s in your head and who it&apos;s for. Lexy shows you what they&apos;ll hear and the moves
          that reach them. The words stay yours.
        </p>
      </header>

      {!mounted ? null : open ? (
        <SituationView key={open.id} situation={open} onBack={() => setView({ kind: "list" })} />
      ) : showNew ? (
        <NewSituation
          canCancel={situations.length > 0}
          onCancel={() => setView({ kind: "list" })}
          onCreated={(id) => setView({ kind: "situation", id })}
        />
      ) : (
        <SituationList
          situations={situations}
          onOpen={(id) => setView({ kind: "situation", id })}
          onNew={() => setView({ kind: "new" })}
        />
      )}
    </div>
  );
}

/* ---------- The list ---------- */

function SituationList({
  situations,
  onOpen,
  onNew,
}: {
  situations: LandSituation[];
  onOpen: (id: string) => void;
  onNew: () => void;
}) {
  return (
    <section className="space-y-5">
      <button type="button" onClick={onNew} className={primary}>
        New situation
      </button>
      <ul className="space-y-3">
        {situations.map((s) => {
          const best = bestLands(s);
          return (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => onOpen(s.id)}
                className="block w-full rounded-2xl border border-[#EDE8E0] bg-white px-5 py-4 text-left shadow-sm transition hover:border-[#8B7355]/50 active:scale-[0.995]"
              >
                <span className={label}>For {s.who}</span>
                <span className="mt-1.5 block font-serif text-[17px] leading-snug text-[#1C1917]">
                  {situationTitle(s)}
                </span>
                <span className="mt-2 block text-[12px] text-[#8B7355]">
                  {best != null ? `Best rep ${best}/10` : s.read ? "Read — not practised yet" : "Not read yet"}
                  {" · "}
                  {new Date(s.updatedAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="text-center text-[11px] text-[#B0A898]">Kept on this device only — never synced.</p>
    </section>
  );
}

/* ---------- Starting one ---------- */

function Chips<T extends string>({
  options,
  labels,
  value,
  onChange,
  disabled,
  name,
}: {
  options: readonly T[];
  labels: Record<T, string>;
  value: T | null;
  onChange: (v: T | null) => void;
  disabled?: boolean;
  name: string;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={name}>
      {options.map((o) => {
        const on = value === o;
        return (
          <button
            key={o}
            type="button"
            aria-pressed={on}
            disabled={disabled}
            onClick={() => onChange(on ? null : o)}
            className={`min-h-10 rounded-full px-4 text-[13px] font-semibold transition ${
              on
                ? "bg-[#1C1917] text-[#F5EFE0]"
                : "border border-[#EDE8E0] bg-[#FEFCF8] text-[#8B7355] hover:border-[#8B7355]/50"
            }`}
          >
            {labels[o]}
          </button>
        );
      })}
    </div>
  );
}

function NewSituation({
  canCancel,
  onCancel,
  onCreated,
}: {
  canCancel: boolean;
  onCancel: () => void;
  onCreated: (id: string) => void;
}) {
  const create = useLand((s) => s.create);
  const [who, setWho] = useState("");
  const [change, setChange] = useState<LandChange | null>(null);
  const [where, setWhere] = useState<LandWhere | null>(null);
  const [text, setText] = useState("");
  const ready = Boolean(who.trim() && text.trim());

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) onCreated(create({ who, change, where, text }));
      }}
      className={`space-y-6 ${card}`}
    >
      <div className="space-y-2">
        <label htmlFor="land-who" className={label}>
          Who&apos;s it for?
        </label>
        <input
          id="land-who"
          value={who}
          onChange={(e) => setWho(e.target.value)}
          maxLength={300}
          placeholder="My boss at the shop — 36, proud of his tech experience"
          className={field}
        />
      </div>

      <div className="space-y-2">
        <p className={label}>
          What should change in them?{" "}
          <span className="font-normal normal-case tracking-normal text-[#B0A898]">— optional</span>
        </p>
        <Chips name="What should change" options={LAND_CHANGES} labels={LAND_CHANGE_LABELS} value={change} onChange={setChange} />
      </div>

      <div className="space-y-2">
        <p className={label}>
          Where will you say it?{" "}
          <span className="font-normal normal-case tracking-normal text-[#B0A898]">— optional</span>
        </p>
        <Chips name="Where you'll say it" options={LAND_WHERE} labels={LAND_WHERE_LABELS} value={where} onChange={setWhere} />
      </div>

      <div className="space-y-2">
        <label htmlFor="land-pour" className={label}>
          Pour it out
        </label>
        <textarea
          id="land-pour"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={9}
          maxLength={MAX_POUR}
          placeholder="Messy is fine. Say it the way it sits in your head — your phone's dictation works too."
          className={`${field} resize-y`}
        />
      </div>

      <div className="space-y-3">
        <button type="submit" disabled={!ready} className={primary}>
          Read it
        </button>
        {canCancel && (
          <button type="button" onClick={onCancel} className="w-full py-2 text-[13px] font-semibold text-[#8B7355]">
            Back to your situations
          </button>
        )}
      </div>
    </form>
  );
}

/* ---------- One situation ---------- */

const READING_STEPS = ["Finding the core…", "Reading them…", "Hearing it their way…", "Choosing the moves…"];

function useCycle(on: boolean, items: string[], everyMs = 2600) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!on) return;
    setI(0);
    const t = setInterval(() => setI((n) => (n + 1) % items.length), everyMs);
    return () => clearInterval(t);
  }, [on, items.length, everyMs]);
  return items[i];
}

function SituationView({ situation: s, onBack }: { situation: LandSituation; onBack: () => void }) {
  const setRead = useLand((st) => st.setRead);
  const addPour = useLand((st) => st.addPour);
  const remove = useLand((st) => st.remove);
  const recordVisit = useOrbUsage((st) => st.recordVisit);
  const [reading, setReading] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);
  const [more, setMore] = useState("");
  const [showMore, setShowMore] = useState(false);
  const step = useCycle(reading, READING_STEPS);
  const readRef = useRef<HTMLDivElement>(null);
  const stale = s.read != null && s.readOf < s.pours.length;

  async function read(target: LandSituation = s) {
    if (reading) return;
    setReading(true);
    setReadError(null);
    recordVisit("land");
    try {
      const r = await readSituation(target);
      setRead(target.id, r, target.pours.length);
      requestAnimationFrame(() => readRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (e) {
      setReadError(e instanceof Error ? e.message : "Lexy couldn't read that one");
    } finally {
      setReading(false);
    }
  }

  // A brand-new situation is read straight away.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!s.read && s.pours.length) void read();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function addMore() {
    const t = more.trim();
    if (!t || reading) return;
    addPour(s.id, t);
    setMore("");
    setShowMore(false);
    const next = useLand.getState().situations.find((x) => x.id === s.id);
    if (next) void read(next);
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="min-h-10 text-[13px] font-semibold text-[#8B7355]">
          ← All situations
        </button>
      </div>

      <div className="space-y-2">
        <p className={label}>For</p>
        <h2 className="font-serif text-xl leading-snug text-[#1C1917] sm:text-2xl">{s.who}</h2>
        {(s.change || s.where) && (
          <p className="text-[12px] text-[#8B7355]">
            {[s.change && `So they ${s.change === "act" ? "act" : s.change}`, s.where && LAND_WHERE_LABELS[s.where]]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
      </div>

      {reading && (
        <div className={`${card} lexy-chase text-center`} aria-live="polite">
          <p className="font-serif text-lg italic text-[#8B7355]">{step}</p>
          <p className="mt-1 text-[12px] text-[#B0A898]">A careful read takes a little while.</p>
        </div>
      )}
      {readError && !reading && (
        <div className="space-y-3">
          <LexyErrorNote message={readError} />
          <button type="button" onClick={() => void read()} className={primary}>
            Try the read again
          </button>
        </div>
      )}

      {stale && !reading && (
        <button
          type="button"
          onClick={() => void read()}
          className="w-full rounded-2xl border border-[#C2A06A]/60 bg-[#FBF5E8] px-5 py-3 text-left text-[13px] text-[#5E4626]"
        >
          You added more since this read. <span className="font-semibold underline">Read it again</span>
        </button>
      )}

      {s.read && (
        <div ref={readRef} className="scroll-mt-24">
          <ReadView read={s.read} />
        </div>
      )}

      <section className="space-y-3">
        {showMore ? (
          <div className={`space-y-3 ${card}`}>
            <label htmlFor="land-more" className={label}>
              Add more
            </label>
            <textarea
              id="land-more"
              value={more}
              onChange={(e) => setMore(e.target.value)}
              rows={6}
              maxLength={MAX_POUR}
              disabled={reading}
              placeholder="Whatever else is in your head about this — new facts, what happened today, what they said."
              className={`${field} resize-y`}
            />
            <button type="button" onClick={addMore} disabled={!more.trim() || reading} className={primary}>
              Add and read again
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowMore(true)}
            className="w-full rounded-full border border-[#EDE8E0] bg-[#FEFCF8] py-3 text-[13px] font-semibold text-[#8B7355] hover:border-[#8B7355]/50"
          >
            + Add more to this
          </button>
        )}
        <PoursSoFar situation={s} />
      </section>

      <Reps situation={s} />

      <div className="space-y-4 border-t border-[#EDE8E0] pt-6 text-center">
        <p className="font-serif text-[14px] italic text-[#8B7355]">
          Lexy won&apos;t write it for you. The gap and the moves are Lexy&apos;s; the words are yours.
        </p>
        <button
          type="button"
          onClick={() => {
            if (window.confirm("Delete this situation and everything in it? This can't be undone.")) {
              remove(s.id);
              onBack();
            }
          }}
          className="text-[12px] text-[#B0A898] underline-offset-2 hover:text-[#B5563E] hover:underline"
        >
          Delete this situation
        </button>
      </div>
    </div>
  );
}

function PoursSoFar({ situation: s }: { situation: LandSituation }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="w-full py-2 text-center text-[12px] text-[#B0A898] hover:text-[#8B7355]"
      >
        {open ? "Hide" : "Show"} what you&apos;ve poured out ({s.pours.length})
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ol
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="space-y-3 overflow-hidden"
          >
            {s.pours.map((p, i) => (
              <li key={p.at + i} className="whitespace-pre-wrap rounded-xl bg-[#FBF8F2] px-4 py-3 text-[14px] leading-relaxed text-[#4A4340]">
                {p.text}
              </li>
            ))}
          </motion.ol>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------- Lexy's read ---------- */

const FLAG_LOOK: Record<LandFlagKind, { title: string; tone: string }> = {
  heat: { title: "Still burning", tone: "border-[#B5563E]/40 bg-[#FBF0EC] text-[#6E3A31]" },
  check: { title: "Check this first", tone: "border-[#C2A06A]/50 bg-[#FBF5E8] text-[#5E4626]" },
  separate: { title: "Its own conversation", tone: "border-[#8A8580]/40 bg-[#F6F4F1] text-[#3B3835]" },
};

function ReadView({ read }: { read: NonNullable<LandSituation["read"]> }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
      {read.flags.length > 0 && (
        <div className="space-y-2">
          {read.flags.map((f, i) => (
            <div key={i} className={`rounded-2xl border px-5 py-3.5 ${FLAG_LOOK[f.kind].tone}`}>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em]">{FLAG_LOOK[f.kind].title}</p>
              <p className="mt-1 text-[14px] leading-relaxed">{f.text}</p>
            </div>
          ))}
        </div>
      )}

      <section className="space-y-2">
        <p className={label}>The core of it</p>
        <p className="font-serif text-[22px] italic leading-snug text-[#1C1917] sm:text-2xl">{read.core}</p>
      </section>

      {read.gap.length > 0 && (
        <section className="space-y-3">
          <p className={label}>What you&apos;d say · what they&apos;ll hear</p>
          <ul className="divide-y divide-[#F0EAE0] overflow-hidden rounded-2xl border border-[#EDE8E0] bg-white">
            {read.gap.map((g, i) => (
              <li key={i} className="space-y-1.5 px-5 py-4">
                <p className="font-serif text-[16px] text-[#1C1917]">“{g.youSay}”</p>
                <p className="text-[14px] leading-relaxed text-[#6E3A31]">
                  <span className="mr-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#B5563E]">They hear</span>
                  {g.theyHear}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {read.keep.length > 0 && (
        <section className="space-y-3">
          <p className={label}>Keep these — they&apos;re yours</p>
          <ul className="space-y-2">
            {read.keep.map((k, i) => (
              <li key={i} className="border-l-2 border-[#C2A06A] pl-4 font-serif text-[16px] italic leading-relaxed text-[#2C2420]">
                “{k}”
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-3">
        <p className={label}>The moves</p>
        <ol className="space-y-3">
          {read.moves.map((m, i) => (
            <li key={i} className={`${card} space-y-2`}>
              <p className="font-serif text-[18px] font-bold leading-snug text-[#1C1917]">
                <span className="mr-2 text-[#C2A06A]">{i + 1}.</span>
                {m.name}
              </p>
              {m.why && <p className="text-[14px] leading-relaxed text-[#4A4340]">{m.why}</p>}
              {m.line && (
                <p className="rounded-xl bg-[#FBF8F2] px-4 py-3 font-serif text-[15px] italic leading-relaxed text-[#5C4632]">
                  “{m.line}”
                </p>
              )}
            </li>
          ))}
        </ol>
      </section>

      {read.ask && (
        <p className="rounded-2xl border border-dashed border-[#C2A06A]/60 px-5 py-3.5 text-[14px] leading-relaxed text-[#5E4626]">
          <span className="font-semibold">Lexy would like to know: </span>
          {read.ask} <span className="text-[#8B7355]">Add it with “Add more”.</span>
        </p>
      )}
    </motion.div>
  );
}

/* ---------- Reps ---------- */

function landsWord(n: number): string {
  if (n >= LANDS_READY) return "Ready to say";
  if (n >= 5) return "Close";
  return "Not yet";
}

function landsColour(n: number): string {
  if (n >= LANDS_READY) return "#8B7355";
  if (n >= 5) return "#C2A06A";
  return "#B5563E";
}

function Reps({ situation: s }: { situation: LandSituation }) {
  const addRep = useLand((st) => st.addRep);
  const recordVisit = useOrbUsage((st) => st.recordVisit);
  const [draft, setDraft] = useState("");
  const [scoring, setScoring] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function score() {
    const d = draft.trim();
    if (!d || scoring) return;
    setScoring(true);
    setError(null);
    recordVisit("land");
    try {
      addRep(s.id, await scoreRep(s, d));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lexy couldn't score that one");
    } finally {
      setScoring(false);
    }
  }

  return (
    <section className="space-y-5">
      <div className="space-y-1">
        <h3 className="font-serif text-xl font-bold text-[#1C1917]">Your rep</h3>
        <p className="text-[13px] leading-relaxed text-[#6A6360]">
          Write it the way you&apos;d actually say it to them. Lexy scores how it lands and gives you one move. Go again
          until it&apos;s ready.
        </p>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void score();
        }}
        className={`space-y-3 ${card} ${scoring ? "lexy-chase" : ""}`}
      >
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void score();
          }}
          rows={5}
          maxLength={MAX_REP}
          disabled={scoring}
          aria-label="Your rep"
          placeholder={s.reps[0] ? "Go again — with the move in mind." : "Your words, first draft. No polishing."}
          className={`${field} resize-y font-serif`}
        />
        <button type="submit" disabled={!draft.trim() || scoring} className={primary}>
          {scoring ? "Hearing it their way…" : "Score it"}
        </button>
      </form>

      {error && <LexyErrorNote message={error} />}

      <ol className="space-y-4">
        <AnimatePresence initial={false}>
          {s.reps.map((r, i) => (
            <motion.li key={r.at} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <RepCard rep={r} number={s.reps.length - i} latest={i === 0} />
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
    </section>
  );
}

function RepCard({ rep, number, latest }: { rep: LandRep; number: number; latest: boolean }) {
  const [showDraft, setShowDraft] = useState(false);
  const colour = landsColour(rep.lands);
  return (
    <div className={`${card} space-y-4 ${latest ? "" : "opacity-80"}`}>
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className={label}>Rep {number}</p>
          <p className="mt-1 text-[13px] font-semibold" style={{ color: colour }}>
            {landsWord(rep.lands)}
          </p>
        </div>
        <p className="font-serif text-4xl font-bold leading-none" style={{ color: colour }}>
          {rep.lands}
          <span className="text-lg font-normal text-[#B0A898]">/10</span>
        </p>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-[#F0EAE0]" aria-hidden>
        <div className="h-full rounded-full" style={{ width: `${rep.lands * 10}%`, background: colour }} />
      </div>

      {rep.theyHear && (
        <p className="text-[14px] leading-relaxed text-[#4A4340]">
          <span className="mr-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#B5563E]">They&apos;ll hear</span>
          {rep.theyHear}
        </p>
      )}

      {rep.keep.length > 0 && (
        <div className="space-y-1.5">
          <p className={label}>Keep</p>
          {rep.keep.map((k, i) => (
            <p key={i} className="border-l-2 border-[#C2A06A] pl-3 font-serif text-[15px] italic text-[#2C2420]">
              “{k}”
            </p>
          ))}
        </div>
      )}

      {rep.move && (
        <div className="space-y-1.5 rounded-xl bg-[#FBF8F2] px-4 py-3">
          <p className={label}>One move</p>
          <p className="font-serif text-[16px] font-bold text-[#1C1917]">{rep.move.name}</p>
          {rep.move.why && <p className="text-[14px] leading-relaxed text-[#4A4340]">{rep.move.why}</p>}
          {rep.move.line && <p className="font-serif text-[15px] italic text-[#5C4632]">“{rep.move.line}”</p>}
        </div>
      )}

      <button
        type="button"
        aria-expanded={showDraft}
        onClick={() => setShowDraft(!showDraft)}
        className="text-[12px] text-[#B0A898] hover:text-[#8B7355]"
      >
        {showDraft ? "Hide" : "Show"} what you wrote
      </button>
      {showDraft && (
        <p className="whitespace-pre-wrap rounded-xl border border-[#F0EAE0] px-4 py-3 font-serif text-[15px] leading-relaxed text-[#4A4340]">
          {rep.draft}
        </p>
      )}
    </div>
  );
}
