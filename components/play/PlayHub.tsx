"use client";

import { Label, PageTitle, Waiting, btn, btnQuiet, textBtn } from "@/components/ui";
import { NOT_FOR_ME_BELOW } from "@/lib/lexyCopy";
import { PRE_BANK } from "@/lib/presuasion/bank";
import { daysBetween } from "@/lib/recall";
import { useRecall } from "@/lib/recallStore";
import { AREAS, areaOf } from "@/lib/speech/areas";
import { BANK } from "@/lib/speech/bank";
import { LEARNED_BOX, ROUND_SIZE, STATUS_LABEL, areaProgress, focusArea, weekSummary } from "@/lib/speech/engine";
import { allItems, useSpeech } from "@/lib/speech/store";
import { todayISODate, useLexicon } from "@/lib/store";
import { useHydrated } from "@/lib/useHydrated";
import Link from "next/link";
import { useMemo, useState } from "react";

const TOOLS = [
  { href: "/practice/recall", name: "Recall", line: "A few of your words come back, to be used in a sentence of your own." },
  { href: "/practice/write", name: "Morning page", line: "Write freely and find the words that fit what you meant." },
];

const pct = (n: number) => Math.round(n * 100);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Yesterday's phrase: did it come up? Asked once, then let go. */
function CarryCheck() {
  const carry = useSpeech((s) => s.carry);
  const answerCarry = useSpeech((s) => s.answerCarry);
  const [said, setSaid] = useState<boolean | null>(null);
  const today = todayISODate();
  if (!carry || carry.date >= today) return null;
  if (carry.used !== null) {
    if (said === null) return null;
    return (
      <p className="mb-10 text-[15px] leading-relaxed text-ink-soft" role="status">
        {said ? "Good. Said once, a phrase starts to become yours." : "No matter. It will keep, and so will the next one."}
      </p>
    );
  }
  const ago = daysBetween(carry.date, today);
  return (
    <section className="mb-10 rounded-2xl border border-line px-6 py-5">
      <Label as="h2">{ago === 1 ? "Yesterday you carried" : "Last time you carried"}</Label>
      <p className="mt-2 font-serif text-[1.35rem] leading-snug text-ink">“{carry.phrase}”</p>
      <p className="mt-3 text-[15px] text-ink-soft">Did it find its way into a conversation?</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          className={btnQuiet}
          onClick={() => {
            setSaid(true);
            answerCarry(true);
          }}
        >
          I said it
        </button>
        <button
          type="button"
          className={textBtn}
          onClick={() => {
            setSaid(false);
            answerCarry(false);
          }}
        >
          Not yet
        </button>
      </div>
    </section>
  );
}

/**
 * Play: games for everyday speech. One round a day, built from what's due and the area you're
 * working on; ten areas to study and master; Pre-suasion, for the moment before a hard
 * conversation; a phrase to carry; and how the week went, in words.
 */
export function PlayHub() {
  const hydrated = useHydrated();
  const { stats, days, daily, pre, extra, carry, carried } = useSpeech();
  const lexicon = useLexicon((s) => s.words);
  const recall = useRecall((s) => s.session);
  const today = todayISODate();

  const focus = useMemo(() => focusArea(allItems(extra), stats, today), [extra, stats, today]);
  const progress = useMemo(() => AREAS.map((a) => areaProgress(a.id, BANK, stats, today)), [stats, today]);

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-xl">
        <PageTitle>Play</PageTitle>
        <Waiting lines={4} />
      </div>
    );
  }

  const round = daily?.date === today ? daily : null;
  const answered = round ? Object.keys(round.results).length : 0;
  const right = round ? Object.values(round.results).filter((r) => r === "right").length : 0;
  const week = weekSummary(days, today);
  const fluent = progress.filter((p) => p.status === "fluent").length;
  const reviewing = progress.reduce((n, p) => n + p.due, 0);

  const weekLines: string[] = [];
  if (week.answered) {
    let line = `This week you played on ${plural(week.daysPractised, "day")} and answered ${plural(week.answered, "game")}`;
    if (week.accuracy !== null) {
      line += `, ${pct(week.accuracy)}% of them apt`;
      if (week.previousAccuracy !== null) {
        const diff = pct(week.accuracy) - pct(week.previousAccuracy);
        line += diff >= 3 ? `, up from ${pct(week.previousAccuracy)}% the week before` : diff <= -3 ? `, against ${pct(week.previousAccuracy)}% the week before` : ", much as the week before";
      }
    }
    weekLines.push(`${line}.`);
  }
  if (fluent) weekLines.push(`Fluent in ${plural(fluent, "area")} of ${AREAS.length}.`);
  if (carried) weekLines.push(`${plural(carried, "phrase")} carried into real conversation.`);

  const preLearned = PRE_BANK.filter((i) => (stats[i.id]?.box ?? 0) >= LEARNED_BOX).length;
  const preNote =
    pre?.date === today && !pre.done ? "Round in progress" : preLearned ? `${preLearned} of ${PRE_BANK.length} learned` : "New";

  const keptBefore = Object.values(lexicon).filter((w) => w.rating >= NOT_FOR_ME_BELOW && (w.added ?? "").slice(0, 10) < today).length;
  const recallNote = recall?.date === today && recall.done ? "Done for today" : keptBefore ? "Words waiting" : "";

  return (
    <div className="mx-auto max-w-xl">
      <PageTitle lede="Short games for the English of every day. A round a day, and the apt word starts to arrive when you need it.">Play</PageTitle>

      <CarryCheck />

      <section className="rounded-2xl border border-line px-6 py-6">
        <Label as="h2">Today’s round</Label>
        {!round && (
          <>
            <p className="mt-2 font-serif text-[1.45rem] leading-snug text-ink">{ROUND_SIZE} short games</p>
            <p className="mt-1 text-[15px] leading-relaxed text-muted">
              Mostly {areaOf(focus)?.name.toLowerCase()}
              {reviewing ? `, with ${plural(Math.min(reviewing, 3), "game")} back for review` : ""}, and a line to say better at the end.
            </p>
            <Link href="/play/round" className={`${btn} mt-5`}>
              Begin
            </Link>
          </>
        )}
        {round && !round.done && (
          <>
            <p className="mt-2 font-serif text-[1.45rem] leading-snug text-ink">
              {answered} of {round.ids.length} played
            </p>
            <Link href="/play/round" className={`${btn} mt-5`}>
              Continue
            </Link>
          </>
        )}
        {round?.done && (
          <>
            <p className="mt-2 font-serif text-[1.45rem] leading-snug text-ink">
              Done · {right} of {answered} apt
            </p>
            {carry?.date === today && (
              <p className="mt-2 text-[15px] leading-relaxed text-muted">
                Carrying today: <span className="font-serif text-[17px] text-ink">“{carry.phrase}”</span>
              </p>
            )}
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <Link href={`/play/round?area=${focus}`} className={btnQuiet}>
                Another round
              </Link>
              <Link href="/play/round" className={textBtn}>
                See today’s answers
              </Link>
            </div>
          </>
        )}
      </section>

      <Link
        href="/play/presuasion"
        className="group mt-4 block rounded-2xl border border-line px-6 py-5 transition-colors hover:border-muted"
      >
        <span className="flex items-baseline justify-between gap-4">
          <span className="font-serif text-[1.3rem] leading-snug text-ink group-hover:text-accent">Pre-suasion</span>
          <span className="shrink-0 text-[13px] text-muted">{preNote}</span>
        </span>
        <span className="mt-1 block text-[14px] leading-relaxed text-muted">
          Tricky moments at work, with friends, in love and in public. Before the hard conversation, how would you begin?
        </span>
      </Link>

      {weekLines.length > 0 && <p className="mt-8 max-w-prose text-[15px] leading-relaxed text-muted">{weekLines.join(" ")}</p>}

      <section className="mt-14">
        <Label as="h2">Areas</Label>
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {AREAS.map((a, i) => {
            const p = progress[i];
            return (
              <li key={a.id}>
                <Link href={`/play/${a.id}`} className="group flex items-baseline justify-between gap-4 py-4">
                  <span className="min-w-0">
                    <span className="block font-serif text-[1.25rem] leading-snug text-ink group-hover:text-accent">{a.name}</span>
                    <span className="mt-0.5 block text-[14px] leading-relaxed text-muted">{a.line}</span>
                  </span>
                  <span className="shrink-0 text-right text-[13px] leading-relaxed text-muted">
                    {p.status === "new" ? STATUS_LABEL.new : `${STATUS_LABEL[p.status]} · ${p.learned} of ${p.total}`}
                    {a.id === focus && !round?.done && <span className="block text-accent">In today’s round</span>}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-14">
        <Label as="h2">More ways to practise</Label>
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {TOOLS.map((t) => (
            <li key={t.href}>
              <Link href={t.href} className="group block py-4">
                <span className="flex items-baseline justify-between gap-4">
                  <span className="font-serif text-[1.25rem] text-ink group-hover:text-accent">{t.name}</span>
                  {t.href === "/practice/recall" && recallNote && <span className="shrink-0 text-[13px] text-muted">{recallNote}</span>}
                </span>
                <span className="mt-0.5 block text-[14px] leading-relaxed text-muted">{t.line}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
