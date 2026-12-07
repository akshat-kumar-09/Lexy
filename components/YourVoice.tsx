"use client";

import { Garment, LookFan } from "@/components/Garments";
import { LexyErrorNote } from "@/components/LexyErrorNote";
import { fitVoice, mirrorVoice, nameVoice } from "@/lib/claude";
import { localISODate } from "@/lib/orbs";
import { useOrbUsage } from "@/lib/store";
import {
  FITTINGS_TO_NAME,
  MAX_LAYERS,
  OUTFITS,
  OUTFIT_SCENE,
  TRAIT_SURE_AT,
  fittingMoment,
  lookName,
  lookSentence,
  outfitById,
  readyToName,
  yoursWord,
  type Look,
  type MirrorRead,
  type NamedVoice,
  type OutfitId,
  type VoiceFitting,
  type VoiceTrait,
  type WornDay,
} from "@/lib/voice";
import { useVoice } from "@/lib/voiceStore";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { useEffect, useState } from "react";

const label = "text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8B7355]";
const card = "rounded-2xl border border-[#EDE8E0] bg-white p-5 shadow-sm sm:p-6";
const field =
  "w-full rounded-xl border border-[#EDE8E0] bg-[#FDFBF7] p-4 text-[16px] leading-relaxed text-[#1C1917] outline-none ring-[#8B7355]/15 placeholder:text-[#C8BFB0] focus:border-[#8B7355] focus:ring-4 disabled:opacity-60";
const primary =
  "w-full min-h-11 rounded-full bg-[#1C1917] py-3.5 text-sm font-semibold text-[#F5EFE0] transition hover:bg-[#2C2920] disabled:opacity-40";
const quiet =
  "min-h-9 rounded-full border border-[#E5DED3] px-3.5 text-[12px] font-medium text-[#6A6360] transition hover:border-[#8B7355]/60 hover:text-[#1C1917] disabled:opacity-40";

const MAX_PIECE = 3000;
const EARLIER_SHOWN = 3;

/** Each fabric's weave, for flat swatches (the garments draw their own). */
const WEAVE: Record<OutfitId, string> = {
  linen:
    "repeating-linear-gradient(0deg, rgba(60,40,20,.07) 0 1px, transparent 1px 3px), repeating-linear-gradient(90deg, rgba(60,40,20,.06) 0 1px, transparent 1px 3px)",
  silk: "linear-gradient(135deg, rgba(255,255,255,.35) 0%, rgba(255,255,255,0) 38%, rgba(255,255,255,.28) 55%, rgba(0,0,0,.12) 100%)",
  denim: "repeating-linear-gradient(45deg, rgba(255,255,255,.12) 0 2px, transparent 2px 4px)",
  wool: "radial-gradient(circle, rgba(255,255,255,.2) 1px, transparent 1.7px) 0 0 / 5px 5px",
  tailored: "repeating-linear-gradient(90deg, rgba(245,239,224,.22) 0 1px, transparent 1px 7px)",
};

const fabric = (id: OutfitId) => `${WEAVE[id]}, ${outfitById(id).swatch}`;

const today = () => localISODate(Date.now());

type View = "wardrobe" | "mirror" | "fit";

/**
 * Your voice: five outfits of language worn to the same evening. Wear one, layer two or three,
 * or write first and let the mirror show what you already wear; change it with the day. Then
 * tailor it in fittings until it's your own. Lexy points at what is already yours and gives
 * one alteration; it never writes for you.
 */
export function YourVoice() {
  const look = useVoice((s) => s.look);
  const wear = useVoice((s) => s.wear);
  const [mounted, setMounted] = useState(false);
  const [chosen, setChosen] = useState<View | null>(null);

  // Everything lives in this browser's storage, so draw nothing until it has been read.
  useEffect(() => setMounted(true), []);

  const view: View = chosen ?? (look.length ? "fit" : "wardrobe");
  const go = (v: View) => {
    setChosen(v);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const put = (l: Look) => {
    wear(l, today());
    go("fit");
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8 pb-10 lg:max-w-4xl">
      <header className="space-y-2">
        <p className={label}>Your voice</p>
        <h1 className="font-serif text-2xl italic leading-[1.15] tracking-tight text-[#1C1917] sm:text-3xl md:text-4xl">
          {view === "mirror" ? "Write first. See what you wear." : "Words that fit who you are."}
        </h1>
        <p className="max-w-xl text-[13px] leading-relaxed text-[#6A6360]">
          {!mounted
            ? null
            : view === "fit"
              ? "Each fitting shows you what's already yours. Change your look whenever the day calls for it."
              : view === "mirror"
                ? "Write a few lines the way you normally write. Lexy shows you which outfits you're already wearing."
                : "Five outfits, one evening. Wear the one that feels most like you, or layer two or three. Not sure? Write first, and Lexy will show you what you already wear."}
        </p>
      </header>

      {!mounted ? null : view === "mirror" ? (
        <Mirror onWear={put} onBack={() => go(look.length ? "fit" : "wardrobe")} />
      ) : view === "fit" && look.length ? (
        <Fittings look={look} onChange={() => go("wardrobe")} onMirror={() => go("mirror")} onWear={put} />
      ) : (
        <Wardrobe
          wearing={look}
          onWear={put}
          onMirror={() => go("mirror")}
          onBack={look.length ? () => go("fit") : undefined}
        />
      )}
    </div>
  );
}

/* ---------- The wardrobe: trying them on ---------- */

function Rail({ onPick }: { onPick: (id: OutfitId) => void }) {
  return (
    <div className="relative pt-1" aria-label="The five outfits">
      <div
        className="absolute inset-x-2 top-[9px] h-[3px] rounded-full bg-gradient-to-b from-[#D8C29A] to-[#A88B5C]"
        aria-hidden
      />
      <ul className="relative flex justify-between gap-1 px-1 sm:justify-center sm:gap-6">
        {OUTFITS.map((o, i) => (
          <li key={o.id}>
            <motion.button
              type="button"
              onClick={() => onPick(o.id)}
              aria-label={`See ${o.name}`}
              initial={{ rotate: i % 2 ? 3 : -3 }}
              animate={{ rotate: 0 }}
              transition={{ type: "spring", stiffness: 60, damping: 4, delay: 0.1 + i * 0.05 }}
              style={{ transformOrigin: "50% 4px" }}
              className="flex flex-col items-center gap-1.5 rounded-xl px-0.5 pb-1 active:scale-95"
            >
              <Garment id={o.id} size={58} hanger />
              <span className="text-[11px] font-medium text-[#6A5A45]">{o.name}</span>
            </motion.button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Wardrobe({
  wearing,
  onWear,
  onMirror,
  onBack,
}: {
  wearing: Look;
  onWear: (look: Look) => void;
  onMirror: () => void;
  onBack?: () => void;
}) {
  const [tray, setTray] = useState<Look>([]);

  const toggle = (id: OutfitId) =>
    setTray((t) => (t.includes(id) ? t.filter((x) => x !== id) : t.length < MAX_LAYERS ? [...t, id] : t));

  return (
    <section className="space-y-6">
      <Rail
        onPick={(id) => document.getElementById(`outfit-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" })}
      />

      <div className="grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={onMirror}
          className="rounded-2xl border border-dashed border-[#C2A06A]/70 bg-[#FBF6EA] px-4 py-3 text-left transition hover:border-[#C2A06A] active:scale-[0.99]"
        >
          <span className="block font-serif text-[16px] font-bold text-[#1C1917]">Not sure? Write first</span>
          <span className="block text-[12.5px] leading-snug text-[#6A5A45]">
            Lexy shows you what you&apos;re already wearing.
          </span>
        </button>
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="rounded-2xl border border-[#EDE8E0] bg-white px-4 py-3 text-left transition hover:border-[#8B7355]/50"
          >
            <span className="block font-serif text-[16px] font-bold text-[#1C1917]">Back to your fittings</span>
            <span className="block text-[12.5px] leading-snug text-[#6A5A45]">Wearing {lookName(wearing)}</span>
          </button>
        ) : (
          <p className="px-1 py-2 text-[12.5px] leading-snug text-[#8B7355]">
            Or read all five and wear the one that fits. Like two or three? Layer them.
          </p>
        )}
      </div>

      <p className="font-serif text-[15px] italic leading-snug text-[#5C4632]">{OUTFIT_SCENE}</p>

      <ul className="space-y-4">
        {OUTFITS.map((o) => {
          const layer = tray.indexOf(o.id);
          const full = tray.length >= MAX_LAYERS && layer < 0;
          const isWorn = wearing.includes(o.id);
          return (
            <li key={o.id} id={`outfit-${o.id}`} className="scroll-mt-20">
              <article className={`${card} space-y-4 ${layer >= 0 ? "ring-2 ring-[#C2A06A]/60" : ""}`}>
                <div className="flex items-center gap-4">
                  <Garment id={o.id} size={64} />
                  <div className="min-w-0">
                    <h2 className="font-serif text-[21px] font-bold leading-tight text-[#1C1917]">{o.name}</h2>
                    <p className="text-[12.5px] text-[#8B7355]">{o.garment}</p>
                    <p className="mt-1 text-[13px] italic text-[#6A6360]">{o.feel}</p>
                    {isWorn && <p className="mt-1 text-[11px] font-semibold text-[#8B7355]">In your look now</p>}
                  </div>
                </div>
                <p className="font-serif text-[16.5px] leading-[1.7] text-[#2C2420]">{o.piece}</p>
                <ul className="flex flex-wrap gap-1.5" aria-label={`How ${o.name} is cut`}>
                  {o.cut.map((c) => (
                    <li key={c} className="rounded-full bg-[#F7F2E8] px-2.5 py-1 text-[11px] text-[#6A5A45]">
                      {c}
                    </li>
                  ))}
                </ul>
                <div className="flex gap-2">
                  <button type="button" onClick={() => onWear([o.id])} className={`${primary} flex-1`}>
                    Wear {o.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggle(o.id)}
                    disabled={full}
                    aria-pressed={layer >= 0}
                    className={`min-h-11 shrink-0 rounded-full border px-4 text-[13px] font-semibold transition disabled:opacity-40 ${
                      layer >= 0
                        ? "border-[#C2A06A] bg-[#FBF6EA] text-[#5E4626]"
                        : "border-[#D9CFC0] text-[#4A4340] hover:border-[#8B7355]"
                    }`}
                  >
                    {layer >= 0 ? `Layer ${layer + 1} ✓` : full ? "3 layers max" : "+ Layer"}
                  </button>
                </div>
              </article>
            </li>
          );
        })}
      </ul>

      <AnimatePresence>
        {tray.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            className="sticky bottom-16 z-20 rounded-2xl border border-[#C2A06A]/60 bg-[#FFFDF8]/95 p-4 shadow-lg backdrop-blur"
          >
            <div className="flex items-center gap-4">
              <LookFan look={tray} size={40} />
              <div className="min-w-0 flex-1">
                <p className={label}>Your look</p>
                <p className="text-[13px] leading-snug text-[#2C2420]">{lookSentence(tray)}</p>
              </div>
            </div>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => onWear(tray)} className={`${primary} flex-1`}>
                {tray.length === 1 ? `Wear ${outfitById(tray[0]).name}` : "Wear this look"}
              </button>
              <button type="button" onClick={() => setTray([])} className={quiet}>
                Clear
              </button>
            </div>
            {tray.length < MAX_LAYERS && (
              <p className="mt-2 text-[11px] text-[#8B7355]">
                The first is underneath; each one you add goes over it. Up to {MAX_LAYERS}.
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <p className="text-center text-[11px] text-[#B0A898]">
        Pick the closest, not a perfect fit. Fitting it to you is the point.
      </p>
    </section>
  );
}

/* ---------- The mirror: write first ---------- */

function BlendBar({ read, height = 14 }: { read: MirrorRead; height?: number }) {
  return (
    <div className="flex overflow-hidden rounded-full shadow-[inset_0_0_0_1px_rgba(0,0,0,0.06)]" style={{ height }}>
      {read.blend.map((b) => (
        <div
          key={b.outfit}
          style={{ width: `${b.share}%`, background: fabric(b.outfit) }}
          title={`${outfitById(b.outfit).name} ${b.share}%`}
        />
      ))}
    </div>
  );
}

function Mirror({ onWear, onBack }: { onWear: (look: Look) => void; onBack: () => void }) {
  const mirrors = useVoice((s) => s.mirrors);
  const addMirror = useVoice((s) => s.addMirror);
  const recordVisit = useOrbUsage((s) => s.recordVisit);
  const [draft, setDraft] = useState("");
  const [looking, setLooking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function look() {
    const d = draft.trim();
    if (!d || looking) return;
    setLooking(true);
    setError(null);
    recordVisit("voice");
    try {
      addMirror(await mirrorVoice(d));
      setDraft("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lexy couldn't read that one");
    } finally {
      setLooking(false);
    }
  }

  const latest = mirrors[0];

  return (
    <section className="space-y-6">
      <button type="button" onClick={onBack} className={quiet}>
        ← Back
      </button>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void look();
        }}
        className={`space-y-3 ${card} ${looking ? "lexy-chase" : ""}`}
      >
        <p className={label}>Write about anything</p>
        <p className="text-[13px] leading-relaxed text-[#6A6360]">
          A message you&apos;d send, something that happened today, what you think about something. Don&apos;t try to
          sound like anything. Just write.
        </p>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void look();
          }}
          rows={7}
          maxLength={MAX_PIECE}
          disabled={looking}
          aria-label="Write the way you normally write"
          placeholder="Five or six lines is plenty."
          className={`${field} resize-y font-serif`}
        />
        <button type="submit" disabled={!draft.trim() || looking} className={primary}>
          {looking ? "Looking at you…" : "Hold up the mirror"}
        </button>
      </form>
      {error && <LexyErrorNote message={error} />}

      <AnimatePresence initial={false}>
        {latest && (
          <motion.div key={latest.at} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <MirrorCard read={latest} onWear={onWear} />
          </motion.div>
        )}
      </AnimatePresence>

      {mirrors.length > 1 && (
        <section className="space-y-3">
          <p className={label}>Your mirrors over time</p>
          <ul className="space-y-2.5">
            {mirrors.slice(0, 8).map((m) => (
              <li key={m.at} className="space-y-1">
                <div className="flex justify-between gap-3 text-[11px] text-[#8B7355]">
                  <span>{m.blend.map((b) => `${outfitById(b.outfit).name} ${b.share}%`).join(" · ")}</span>
                  <span className="shrink-0">
                    {new Date(m.at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                  </span>
                </div>
                <BlendBar read={m} height={8} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}

function MirrorCard({ read, onWear }: { read: MirrorRead; onWear: (look: Look) => void }) {
  return (
    <article className={`${card} space-y-5`}>
      <div className="space-y-2">
        <p className={label}>What you&apos;re already wearing</p>
        <BlendBar read={read} />
      </div>
      <ul className="space-y-3">
        {read.blend.map((b) => {
          const o = outfitById(b.outfit);
          return (
            <li key={b.outfit} className="flex gap-3">
              <Garment id={b.outfit} size={34} />
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-[14px] text-[#1C1917]">
                  <span className="font-semibold">{o.name}</span>{" "}
                  <span className="tabular-nums text-[#8B7355]">{b.share}%</span>
                </p>
                {b.evidence.map((e, i) => (
                  <p key={i} className="font-serif text-[14px] italic leading-snug text-[#4A4340]">
                    “{e}”
                  </p>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
      {read.read && <p className="text-[14.5px] leading-relaxed text-[#2C2420]">{read.read}</p>}
      <div className="space-y-3 rounded-xl bg-[#FBF8F2] px-4 py-4">
        <p className={label}>Lexy would dress you in</p>
        <div className="flex items-center gap-4">
          <LookFan look={read.look} size={48} />
          <div className="min-w-0">
            <p className="text-[14px] font-semibold leading-snug text-[#1C1917]">{lookSentence(read.look)}</p>
            {read.why && <p className="mt-1 text-[13px] leading-relaxed text-[#4A4340]">{read.why}</p>}
          </div>
        </div>
        <button type="button" onClick={() => onWear(read.look)} className={primary}>
          Wear this look
        </button>
      </div>
    </article>
  );
}

/* ---------- Fittings ---------- */

function WeekStrip({ days }: { days: WornDay[] }) {
  const now = new Date();
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - i), 12);
    const date = localISODate(d.getTime());
    return {
      date,
      letter: d.toLocaleDateString(undefined, { weekday: "narrow" }),
      worn: days.find((x) => x.date === date),
    };
  });
  if (!week.some((d) => d.worn)) return null;
  return (
    <div className="space-y-2">
      <p className={label}>Your week in outfits</p>
      <ol className="grid grid-cols-7 gap-1.5">
        {week.map((d, i) => (
          <li key={d.date} className="flex flex-col items-center gap-1">
            <span
              className="flex h-9 w-full flex-col justify-end gap-[2px]"
              title={d.worn ? lookName(d.worn.look) : "Nothing worn"}
            >
              {d.worn ? (
                [...d.worn.look]
                  .reverse()
                  .map((id) => (
                    <span key={id} className="block h-[8px] w-full rounded-[3px]" style={{ background: fabric(id) }} />
                  ))
              ) : (
                <span className="block h-[8px] w-full rounded-[3px] border border-dashed border-[#E2D9CB]" />
              )}
            </span>
            <span className={`text-[10px] ${i === 6 ? "font-semibold text-[#1C1917]" : "text-[#B0A898]"}`}>
              {d.letter}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function TodaysLook({
  look,
  onChange,
  onMirror,
  onWear,
}: {
  look: Look;
  onChange: () => void;
  onMirror: () => void;
  onWear: (look: Look) => void;
}) {
  const lookDate = useVoice((s) => s.lookDate);
  const days = useVoice((s) => s.days);
  const [showPieces, setShowPieces] = useState(false);
  const newDay = lookDate !== today();

  return (
    <section className={`${card} space-y-4`}>
      {newDay && (
        <div className="space-y-2.5 rounded-xl bg-[#FBF6EA] px-4 py-3">
          <p className="font-serif text-[17px] font-bold text-[#1C1917]">A new day. What are you wearing?</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => onWear(look)} className={`${quiet} border-[#C2A06A] bg-white text-[#1C1917]`}>
              Same as last time
            </button>
            <button type="button" onClick={onChange} className={quiet}>
              Something else
            </button>
          </div>
        </div>
      )}
      <div className="flex items-center gap-4">
        <LookFan look={look} size={look.length > 1 ? 46 : 56} />
        <div className="min-w-0 flex-1">
          <p className={label}>{newDay ? "Last worn" : "Today's look"}</p>
          <p className="font-serif text-[17px] leading-snug text-[#1C1917]">{lookSentence(look)}</p>
          <p className="mt-0.5 text-[12.5px] italic text-[#8B7355]">{look.map((id) => outfitById(id).feel).join(" ")}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onChange} className={quiet}>
          Change look
        </button>
        <button type="button" onClick={onMirror} className={quiet}>
          Mirror
        </button>
        <button type="button" aria-expanded={showPieces} onClick={() => setShowPieces(!showPieces)} className={quiet}>
          {showPieces ? "Hide examples" : look.length > 1 ? "See the examples" : "See the example"}
        </button>
      </div>
      {showPieces &&
        look.map((id) => (
          <div key={id} className="space-y-1 rounded-xl bg-[#FBF8F2] px-4 py-3">
            <p className={label}>{outfitById(id).name}</p>
            <p className="font-serif text-[15px] leading-relaxed text-[#4A4340]">{outfitById(id).piece}</p>
          </div>
        ))}
      <WeekStrip days={days} />
    </section>
  );
}

function Fittings({
  look,
  onChange,
  onMirror,
  onWear,
}: {
  look: Look;
  onChange: () => void;
  onMirror: () => void;
  onWear: (look: Look) => void;
}) {
  const fittings = useVoice((s) => s.fittings);
  const traits = useVoice((s) => s.traits);
  const voice = useVoice((s) => s.voice);
  const [showAll, setShowAll] = useState(false);

  const latest = fittings[0];
  const earlier = fittings.slice(1);
  const shown = showAll ? earlier : earlier.slice(0, EARLIER_SHOWN);

  return (
    <div className="space-y-8">
      {voice && <VoiceCard voice={voice} />}

      <TodaysLook look={look} onChange={onChange} onMirror={onMirror} onWear={onWear} />

      <FittingForm look={look} number={fittings.length + 1} />

      <AnimatePresence initial={false}>
        {latest && (
          <motion.div key={latest.at} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <FittingCard fitting={latest} number={fittings.length} latest />
          </motion.div>
        )}
      </AnimatePresence>

      <Traits traits={traits} fittings={fittings} voice={voice} />

      {earlier.length > 0 && (
        <section className="space-y-4">
          <p className={label}>Earlier fittings</p>
          <ol className="space-y-4">
            {shown.map((f, i) => (
              <li key={f.at}>
                <FittingCard fitting={f} number={fittings.length - 1 - i} latest={false} />
              </li>
            ))}
          </ol>
          {earlier.length > EARLIER_SHOWN && (
            <button type="button" onClick={() => setShowAll(!showAll)} className={`${quiet} w-full`}>
              {showAll ? "Show fewer" : `Show all ${earlier.length}`}
            </button>
          )}
        </section>
      )}

      <p className="text-center text-[11px] text-[#B0A898]">Kept on this device only — never synced.</p>
    </div>
  );
}

function FittingForm({ look, number }: { look: Look; number: number }) {
  const momentAt = useVoice((s) => s.momentAt);
  const lookDate = useVoice((s) => s.lookDate);
  const nextMoment = useVoice((s) => s.nextMoment);
  const addFitting = useVoice((s) => s.addFitting);
  const wear = useVoice((s) => s.wear);
  const traits = useVoice((s) => s.traits);
  const recordVisit = useOrbUsage((s) => s.recordVisit);
  const [own, setOwn] = useState(false);
  const [draft, setDraft] = useState("");
  const [fitting, setFitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const moment = own ? "" : fittingMoment(momentAt);

  async function fit() {
    const d = draft.trim();
    if (!d || fitting) return;
    setFitting(true);
    setError(null);
    recordVisit("voice");
    const date = today();
    // Writing in it is wearing it: a fitting on a new day keeps the look for today.
    if (lookDate !== date) wear(look, date);
    try {
      addFitting(await fitVoice({ look, moment, draft: d, traits }), date);
      setDraft("");
      setOwn(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lexy couldn't read that one");
    } finally {
      setFitting(false);
    }
  }

  return (
    <section className="space-y-4">
      <div className="space-y-1">
        <h2 className="font-serif text-xl font-bold text-[#1C1917]">Fitting {number}</h2>
        <p className="text-[13px] leading-relaxed text-[#6A6360]">
          A few lines about your own life, in {lookName(look)}. Lexy shows you what&apos;s already yours and one thing
          to alter. It won&apos;t write it for you.
        </p>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void fit();
        }}
        className={`space-y-3 ${card} ${fitting ? "lexy-chase" : ""}`}
      >
        <div className="space-y-2">
          <p className={label}>Write about</p>
          <p className="font-serif text-[18px] italic leading-snug text-[#1C1917]">
            {own ? "Anything of your own." : moment}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={fitting}
              onClick={() => {
                setOwn(false);
                nextMoment();
              }}
              className={quiet}
            >
              Another moment
            </button>
            {!own && (
              <button type="button" disabled={fitting} onClick={() => setOwn(true)} className={quiet}>
                My own
              </button>
            )}
          </div>
        </div>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void fit();
          }}
          rows={6}
          maxLength={MAX_PIECE}
          disabled={fitting}
          aria-label={`Fitting ${number}`}
          placeholder={number > 1 ? "Again, with the alteration in mind." : "Four or five lines is plenty. No polishing."}
          className={`${field} resize-y font-serif`}
        />
        <ul className="flex flex-wrap gap-1.5" aria-label="How your look is cut">
          {look
            .flatMap((id) => outfitById(id).cut.slice(0, look.length > 1 ? 2 : 4))
            .map((c) => (
              <li key={c} className="rounded-full bg-[#F7F2E8] px-2.5 py-1 text-[11px] text-[#6A5A45]">
                {c}
              </li>
            ))}
        </ul>
        <button type="submit" disabled={!draft.trim() || fitting} className={primary}>
          {fitting ? "Tailoring…" : "Fit it"}
        </button>
      </form>
      {error && <LexyErrorNote message={error} />}
    </section>
  );
}

function yoursColour(n: number): string {
  if (n >= 9) return "#B8862E";
  if (n >= 7) return "#8B7355";
  if (n >= 4) return "#C2A06A";
  return "#B5563E";
}

function FittingCard({ fitting: f, number, latest }: { fitting: VoiceFitting; number: number; latest: boolean }) {
  const [showDraft, setShowDraft] = useState(latest);
  const colour = yoursColour(f.yours);
  return (
    <article className={`${card} space-y-4 ${latest ? "" : "opacity-85"}`}>
      <div className="flex items-end justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          {f.look.length > 0 && <LookFan look={f.look} size={26} />}
          <div className="min-w-0">
            <p className={label}>
              Fitting {number} · {lookName(f.look)}
            </p>
            <p className="mt-1 text-[13px] font-semibold" style={{ color: colour }}>
              {yoursWord(f.yours)}
            </p>
          </div>
        </div>
        <p className="shrink-0 text-right font-serif text-4xl font-bold leading-none" style={{ color: colour }}>
          {f.yours}
          <span className="text-lg font-normal text-[#B0A898]">/10</span>
          <span className="mt-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#B0A898]">yours</span>
        </p>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-[#F0EAE0]" aria-hidden>
        <div className="h-full rounded-full" style={{ width: `${f.yours * 10}%`, background: colour }} />
      </div>

      {f.fits.length > 0 && (
        <div className="space-y-1.5">
          <p className={label}>Where it fits you</p>
          {f.fits.map((k, i) => (
            <p key={i} className="border-l-2 border-[#C2A06A] pl-3 font-serif text-[15px] italic text-[#2C2420]">
              “{k}”
            </p>
          ))}
        </div>
      )}

      {f.pulls.length > 0 && (
        <div className="space-y-2">
          <p className={label}>Where it pulls</p>
          {f.pulls.map((p, i) => (
            <div key={i} className="space-y-0.5">
              <p className="font-serif text-[15px] italic text-[#6E3A31]">“{p.phrase}”</p>
              <p className="text-[13.5px] leading-relaxed text-[#4A4340]">{p.why}</p>
            </div>
          ))}
        </div>
      )}

      {f.signature.length > 0 && (
        <div className="space-y-2">
          <p className={label}>Yours alone</p>
          {f.signature.map((t, i) => (
            <p key={i} className="text-[14px] leading-relaxed text-[#4A4340]">
              <span className="font-semibold text-[#1C1917]">{t.name}.</span> {t.detail}
            </p>
          ))}
        </div>
      )}

      {f.alteration && (
        <div className="space-y-1.5 rounded-xl bg-[#FBF8F2] px-4 py-3">
          <p className={label}>One alteration</p>
          <p className="font-serif text-[16px] font-bold text-[#1C1917]">{f.alteration.name}</p>
          {f.alteration.why && <p className="text-[14px] leading-relaxed text-[#4A4340]">{f.alteration.why}</p>}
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
        <div className="space-y-1 rounded-xl border border-[#F0EAE0] px-4 py-3">
          {f.moment && <p className="text-[11px] italic text-[#8B7355]">{f.moment}</p>}
          <p className="whitespace-pre-wrap font-serif text-[15px] leading-relaxed text-[#4A4340]">{f.draft}</p>
        </div>
      )}
    </article>
  );
}

/* ---------- What's yours so far ---------- */

function Traits({
  traits,
  fittings,
  voice,
}: {
  traits: VoiceTrait[];
  fittings: VoiceFitting[];
  voice: NamedVoice | null;
}) {
  const setVoice = useVoice((s) => s.setVoice);
  const recordVisit = useOrbUsage((s) => s.recordVisit);
  const [naming, setNaming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!fittings.length) return null;

  const ready = readyToName(fittings.length, traits);
  const newSince = voice ? fittings.length - voice.fittings : 0;
  const canName = ready && (!voice || newSince >= FITTINGS_TO_NAME);

  async function name() {
    if (naming) return;
    setNaming(true);
    setError(null);
    recordVisit("voice");
    try {
      setVoice(await nameVoice({ traits, fittings }));
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lexy couldn't name it this time");
    } finally {
      setNaming(false);
    }
  }

  return (
    <section className={`${card} space-y-4`}>
      <div className="space-y-1">
        <p className={label}>What&apos;s yours so far</p>
        <p className="text-[13px] leading-relaxed text-[#6A6360]">
          Habits of your own voice, whatever you&apos;re wearing. The more often Lexy sees one, the more surely it&apos;s
          yours.
        </p>
      </div>
      {traits.length > 0 ? (
        <ul className="space-y-3">
          {traits.map((t) => (
            <li key={t.name} className="flex gap-3">
              <span
                className="mt-1.5 flex w-[38px] shrink-0 gap-0.5"
                aria-label={`Seen ${t.seen} ${t.seen === 1 ? "time" : "times"}`}
              >
                {Array.from({ length: Math.min(5, t.seen) }, (_, i) => (
                  <span key={i} className="h-1.5 w-1.5 rounded-full bg-[#C2A06A]" />
                ))}
              </span>
              <p className="text-[14px] leading-relaxed text-[#4A4340]">
                <span className={`font-semibold ${t.seen >= TRAIT_SURE_AT ? "text-[#1C1917]" : "text-[#6A6360]"}`}>
                  {t.name}.
                </span>{" "}
                {t.detail}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[14px] text-[#8B7355]">Nothing yet. Keep fitting.</p>
      )}

      {canName ? (
        <button
          type="button"
          onClick={() => void name()}
          disabled={naming}
          className={`${primary} ${naming ? "lexy-chase" : ""}`}
        >
          {naming ? "Finding its name…" : voice ? "Name it again" : "Name my voice"}
        </button>
      ) : (
        <p className="rounded-xl border border-dashed border-[#C2A06A]/60 px-4 py-3 text-[13px] leading-relaxed text-[#5E4626]">
          {voice
            ? `Lexy can name it again after ${FITTINGS_TO_NAME - newSince} more ${FITTINGS_TO_NAME - newSince === 1 ? "fitting" : "fittings"}.`
            : fittings.length < FITTINGS_TO_NAME
              ? `Lexy names your voice after ${FITTINGS_TO_NAME} fittings. ${fittings.length} of ${FITTINGS_TO_NAME} done.`
              : "Almost. Lexy names your voice once one of these shows up twice."}
        </p>
      )}
      {error && <LexyErrorNote message={error} />}
    </section>
  );
}

/* ---------- The voice they've found ---------- */

function VoiceCard({ voice }: { voice: NamedVoice }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-4 rounded-2xl border border-[#C2A06A]/50 bg-[#FBF6EA] p-5 shadow-sm sm:p-6"
    >
      <div className="space-y-1.5">
        <p className={label}>Your voice</p>
        <p className="font-serif text-[28px] italic leading-tight text-[#1C1917]">{voice.name}</p>
        {voice.line && <p className="text-[14px] leading-relaxed text-[#4A4340]">{voice.line}</p>}
      </div>
      {voice.traits.length > 0 && (
        <ul className="space-y-1.5">
          {voice.traits.map((t) => (
            <li key={t.name} className="text-[14px] leading-relaxed text-[#4A4340]">
              <span className="font-semibold text-[#1C1917]">{t.name}.</span> {t.detail}
            </li>
          ))}
        </ul>
      )}
      {voice.lines.length > 0 && (
        <div className="space-y-1.5">
          <p className={label}>In your words</p>
          {voice.lines.map((l, i) => (
            <p key={i} className="border-l-2 border-[#C2A06A] pl-3 font-serif text-[15px] italic text-[#2C2420]">
              “{l}”
            </p>
          ))}
        </div>
      )}
      {voice.next && (
        <p className="text-[13.5px] leading-relaxed text-[#5E4626]">
          <span className="font-semibold">Keep working on: </span>
          {voice.next}
        </p>
      )}
      {voice.look.length > 0 && (
        <div className="flex items-center gap-3 border-t border-[#C2A06A]/30 pt-3">
          <LookFan look={voice.look} size={24} />
          <p className="text-[11px] text-[#A89A86]">
            Usually in {lookName(voice.look)} · named after {voice.fittings}{" "}
            {voice.fittings === 1 ? "fitting" : "fittings"}
          </p>
        </div>
      )}
    </motion.section>
  );
}

/* ---------- The way in, from My Lexy ---------- */

/** My Lexy holds your words and your voice: this card is the way into the wardrobe. */
export function VoiceEntry() {
  const look = useVoice((s) => s.look);
  const voice = useVoice((s) => s.voice);
  const fittings = useVoice((s) => s.fittings.length);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return <div className="h-[88px]" aria-hidden />;

  const shown: Look = voice?.look.length ? voice.look : look.length ? look : ["linen", "silk", "tailored"];
  const title = voice ? voice.name : look.length ? `Wearing ${lookName(look)}` : "Find a voice that fits you";
  const sub = voice
    ? "Keep tailoring"
    : look.length
      ? fittings
        ? `${fittings} ${fittings === 1 ? "fitting" : "fittings"} so far · next fitting`
        : "Ready for your first fitting"
      : "Five outfits, one evening. Try them on";

  return (
    <Link
      href="/voice"
      className="flex items-center gap-4 rounded-2xl border border-[#C2A06A]/45 bg-[#FBF6EA] px-5 py-4 shadow-sm transition hover:border-[#C2A06A] active:scale-[0.995]"
    >
      <LookFan look={shown} size={34} />
      <span className="min-w-0 flex-1">
        <span className={`${label} block`}>Your voice</span>
        <span className={`mt-0.5 block font-serif text-[18px] leading-snug text-[#1C1917] ${voice ? "italic" : ""}`}>
          {title}
        </span>
        <span className="mt-0.5 block text-[12px] text-[#8B7355]">{sub} →</span>
      </span>
    </Link>
  );
}
