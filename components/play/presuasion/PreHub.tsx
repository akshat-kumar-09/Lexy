"use client";

import { preRoundHref } from "@/components/play/presuasion/PreRound";
import { Label, PageTitle, btn, textBtn } from "@/components/ui";
import { PRE_ROUND_SIZE, worldProgress } from "@/lib/presuasion/engine";
import { HONEST_OPENING, PRINCIPLES, WORLDS, worldOf } from "@/lib/presuasion/ideas";
import { STATUS_LABEL } from "@/lib/speech/engine";
import { useSpeech } from "@/lib/speech/store";
import { todayISODate } from "@/lib/store";
import { useHydrated } from "@/lib/useHydrated";
import Link from "next/link";
import { useMemo } from "react";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * Pre-suasion: the moment before a hard conversation. A round of tricky situations from four
 * worlds, the ideas behind a good opening, and the rule over them all: open honestly.
 */
export function PreHub() {
  const hydrated = useHydrated();
  const stats = useSpeech((s) => s.stats);
  const pre = useSpeech((s) => s.pre);
  const today = todayISODate();
  const progress = useMemo(() => WORLDS.map((w) => worldProgress(w.id, stats, today)), [stats, today]);

  const live = hydrated && pre?.date === today && !pre.done ? pre : null;
  const answered = live ? Object.keys(live.results).length : 0;
  const due = hydrated ? progress.reduce((n, p) => n + p.due, 0) : 0;

  return (
    <div className="mx-auto max-w-xl">
      <Link href="/play" className={`${textBtn} -mt-2 mb-6`}>
        ← Play
      </Link>
      <PageTitle lede="The moment before a hard conversation decides much of how it goes. Practise the first few words: when to say them, and what to put first.">
        Pre-suasion
      </PageTitle>

      <section className="rounded-2xl border border-line px-6 py-6">
        <Label as="h2">A round</Label>
        {live ? (
          <>
            <p className="mt-2 font-serif text-[1.45rem] leading-snug text-ink">
              {answered} of {live.ids.length} played{live.world ? ` · ${worldOf(live.world)?.name}` : ""}
            </p>
            <Link href={preRoundHref(live.world)} className={`${btn} mt-5`}>
              Continue
            </Link>
          </>
        ) : (
          <>
            <p className="mt-2 font-serif text-[1.45rem] leading-snug text-ink">{PRE_ROUND_SIZE} tricky situations</p>
            <p className="mt-1 text-[15px] leading-relaxed text-muted">
              From all four worlds{due ? `, with ${plural(Math.min(due, 2), "situation")} back for review` : ""}. Pick the best way in, then open
              the last one in your own words.
            </p>
            <Link href={preRoundHref()} className={`${btn} mt-5`}>
              Begin
            </Link>
          </>
        )}
      </section>

      <section className="mt-14">
        <Label as="h2">Worlds</Label>
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {WORLDS.map((w, i) => {
            const p = progress[i];
            return (
              <li key={w.id}>
                <Link href={preRoundHref(w.id)} className="group flex items-baseline justify-between gap-4 py-4">
                  <span className="min-w-0">
                    <span className="block font-serif text-[1.25rem] leading-snug text-ink group-hover:text-accent">{w.name}</span>
                    <span className="mt-0.5 block text-[14px] leading-relaxed text-muted">{w.line}</span>
                  </span>
                  {hydrated && (
                    <span className="shrink-0 text-right text-[13px] leading-relaxed text-muted">
                      {p.status === "new" ? STATUS_LABEL.new : `${STATUS_LABEL[p.status]} · ${p.learned} of ${p.total}`}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-14">
        <Label as="h2">The ideas</Label>
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {PRINCIPLES.map((p) => (
            <li key={p.id} className="py-4">
              <p className="font-serif text-[1.2rem] leading-snug text-ink">{p.name}</p>
              <p className="mt-1 max-w-prose text-[14px] leading-relaxed text-muted">{p.idea}</p>
              <p className="mt-2 font-serif text-[16px] leading-snug text-ink-soft">“{p.example}”</p>
            </li>
          ))}
        </ul>
        <div className="mt-6 border-l-2 border-line pl-4">
          <p className="text-[13px] font-medium text-muted">Over all of them</p>
          <p className="mt-1 max-w-prose text-[15px] leading-relaxed text-ink-soft">{HONEST_OPENING}</p>
        </div>
      </section>

      <p className="mt-14 text-[13px] leading-relaxed text-muted">
        Inspired by Robert Cialdini’s book <i>Pre-Suasion</i>. The situations and the way the ideas are put are Lexy’s own.
      </p>
    </div>
  );
}
