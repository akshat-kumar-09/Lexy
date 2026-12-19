"use client";

import { Marks } from "@/components/play/Round";
import { OpenGame, OpenerGame } from "@/components/play/presuasion/PreGames";
import { Label, Waiting, btn, btnQuiet } from "@/components/ui";
import { preItem } from "@/lib/presuasion/bank";
import { bestLine, buildPreRound } from "@/lib/presuasion/engine";
import { worldOf } from "@/lib/presuasion/ideas";
import type { PreItem, WorldId } from "@/lib/presuasion/types";
import { useSpeech, type RoundSession } from "@/lib/speech/store";
import type { Result } from "@/lib/speech/types";
import { todayISODate } from "@/lib/store";
import { useHydrated } from "@/lib/useHydrated";
import Link from "next/link";
import { useCallback, useEffect, useRef } from "react";

function newPreRound(today: string, world?: WorldId) {
  const st = useSpeech.getState();
  const ids = buildPreRound({ stats: st.stats, today, world, salt: String(Date.now()) });
  st.start("pre", { date: today, ids, ...(world ? { world } : {}) });
}

export const preRoundHref = (world?: WorldId) => (world ? `/play/presuasion/round?world=${world}` : "/play/presuasion/round");

/**
 * A round of Pre-suasion: a few tricky situations, one at a time. Pick the best way in, see why,
 * and open the last one in your own words. It picks up where you left it.
 */
export function PreRound({ world }: { world?: WorldId }) {
  const hydrated = useHydrated();
  const session = useSpeech((s) => s.pre);
  const today = todayISODate();
  const begun = useRef(false);
  const nextBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!hydrated || begun.current) return;
    begun.current = true;
    const s = useSpeech.getState().pre;
    const carryOn = s?.date === today && s.world === world && !s.done;
    if (!carryOn) newPreRound(today, world);
  }, [hydrated, today, world]);

  const live = session && session.date === today && session.world === world ? session : null;
  const id = live && !live.done ? live.ids[live.at] : undefined;
  const item = id ? preItem(id) : undefined;
  const result = id ? live?.results[id] : undefined;

  // A situation that's gone (rewritten since) is skipped.
  useEffect(() => {
    if (live && !live.done && id && !item && !result) useSpeech.getState().advance("pre");
    if (live && !live.done && live.at >= live.ids.length) useSpeech.getState().finish("pre", null);
  }, [live, id, item, result]);

  useEffect(() => {
    if (result) nextBtn.current?.focus({ preventScroll: true });
  }, [result]);

  const onAnswer = useCallback(
    (r: Result) => {
      if (id) useSpeech.getState().answer("pre", id, r, today);
    },
    [id, today]
  );

  function next() {
    const st = useSpeech.getState();
    const s = st.pre;
    if (!s) return;
    if (s.at >= s.ids.length - 1) st.finish("pre", null);
    else st.advance("pre");
    window.scrollTo({ top: 0 });
  }

  if (!hydrated || !live) return <Waiting lines={4} className="mx-auto mt-4 max-w-xl" />;

  if (live.done) {
    return (
      <Summary
        session={live}
        world={world}
        onAgain={() => {
          newPreRound(today, world);
          window.scrollTo({ top: 0 });
        }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-10">
        <div className="flex items-baseline justify-between gap-4 text-[13px] text-muted">
          <span>
            {world ? worldOf(world)?.name : "Pre-suasion"} · {Math.min(live.at + 1, live.ids.length)} of {live.ids.length}
          </span>
          <Link href="/play/presuasion" className="hover:text-ink">
            Leave
          </Link>
        </div>
        <Marks session={live} />
      </div>

      {item && (
        <article key={item.id} data-game={item.kind}>
          {!world && (
            <Label as="p" className="mb-4">
              {worldOf(item.world)?.name}
            </Label>
          )}
          {item.kind === "opener" ? (
            <OpenerGame item={item} done={result} onAnswer={onAnswer} />
          ) : (
            <OpenGame item={item} done={result} onAnswer={onAnswer} />
          )}
        </article>
      )}

      {result && (
        <div className="mt-10">
          <button ref={nextBtn} type="button" onClick={next} className={btn}>
            {live.at >= live.ids.length - 1 ? "See how it went" : "Next"}
          </button>
        </div>
      )}
    </div>
  );
}

function Summary({ session, world, onAgain }: { session: RoundSession; world?: WorldId; onAgain: () => void }) {
  const results = Object.values(session.results);
  const right = results.filter((r) => r === "right").length;
  const close = results.filter((r) => r === "close").length;
  const missed = session.ids
    .filter((id) => session.results[id] && session.results[id] !== "right")
    .map((id) => preItem(id))
    .filter((i): i is PreItem => Boolean(i));

  const verdict =
    results.length === 0
      ? "Nothing answered this time."
      : right === results.length
        ? "Every door opened."
        : `${right} of ${results.length} well opened${close ? `, ${close} nearly` : ""}.`;

  return (
    <div className="mx-auto max-w-xl">
      <p className="text-[13px] text-muted">{world ? worldOf(world)?.name : "Pre-suasion"}</p>
      <h1 className="mt-2 font-serif text-[2rem] leading-tight tracking-tight text-ink">Round done</h1>
      <p className="mt-2 text-[15px] text-muted">{verdict}</p>

      {missed.length > 0 && (
        <section className="mt-10">
          <Label as="h2">Better ways in</Label>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {missed.map((i) => (
              <li key={i.id} className="py-4">
                <p className="text-[14px] leading-relaxed text-muted">{i.situation}</p>
                <p className="mt-1 font-serif text-[17px] leading-snug text-ink">“{bestLine(i)}”</p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[13px] text-muted">These come back tomorrow.</p>
        </section>
      )}

      <div className="mt-10 flex flex-wrap items-center gap-2">
        <Link href="/play/presuasion" className={btn}>
          Back to Pre-suasion
        </Link>
        <button type="button" onClick={onAgain} className={btnQuiet}>
          Another round
        </button>
      </div>
    </div>
  );
}
