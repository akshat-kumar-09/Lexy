"use client";

import { ChooseGame, ElevateGame, MendGame, OrderGame, WordGame } from "@/components/play/games";
import { Label, Waiting, btn, btnQuiet } from "@/components/ui";
import { todayISODate, useLexicon } from "@/lib/store";
import { areaOf } from "@/lib/speech/areas";
import { WORD_REF, buildRound, focusArea, mended, pickCarry, wordChoice, type WordChoice } from "@/lib/speech/engine";
import { allItems, useSpeech, type RoundKind, type RoundSession } from "@/lib/speech/store";
import type { AreaId, Result, SpeechItem } from "@/lib/speech/types";
import { useHydrated } from "@/lib/useHydrated";
import type { LexiconWord } from "@/lib/types";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef } from "react";

type Entry = { kind: "word"; id: string; game: WordChoice } | { kind: "item"; id: string; item: SpeechItem };

function useEntries(words: LexiconWord[]) {
  const extra = useSpeech((s) => s.extra);
  const byId = useMemo(() => new Map(allItems(extra).map((i) => [i.id, i])), [extra]);
  return useCallback(
    (id: string): Entry | null => {
      if (id.startsWith(WORD_REF)) {
        const game = wordChoice(id, words);
        return game ? { kind: "word", id, game } : null;
      }
      const item = byId.get(id);
      return item ? { kind: "item", id, item } : null;
    },
    [byId, words]
  );
}

function newRound(kind: RoundKind, today: string, words: LexiconWord[], area?: AreaId) {
  const st = useSpeech.getState();
  const ids = buildRound({
    items: allItems(st.extra),
    stats: st.stats,
    today,
    words,
    area,
    salt: kind === "free" ? String(Date.now()) : "",
  });
  st.start(kind, { date: today, area, ids });
}

/** Quiet marks for the round: how each answer went, and where you are. */
export function Marks({ session }: { session: RoundSession }) {
  return (
    <div className="mt-3 flex gap-1" aria-hidden>
      {session.ids.map((id, i) => {
        const r = session.results[id];
        const tone = r === "right" ? "bg-good" : r === "close" ? "bg-warn" : r === "wrong" ? "bg-bad" : i === session.at ? "bg-ink/70" : "bg-line";
        return <span key={id} className={`h-[3px] flex-1 rounded-full ${tone} ${r ? "opacity-60" : ""}`} />;
      })}
    </div>
  );
}

/**
 * A round of Play: today's round, or a round of one area. Eight short games, one at a time,
 * with the answer explained after each; it picks up where you left it.
 */
export function Round({ area }: { area?: AreaId }) {
  const hydrated = useHydrated();
  const kind: RoundKind = area ? "free" : "daily";
  const session = useSpeech((s) => s[kind]);
  const lexicon = useLexicon((s) => s.words);
  const words = useMemo(() => Object.values(lexicon), [lexicon]);
  const resolve = useEntries(words);
  const today = todayISODate();
  const begun = useRef(false);
  const nextBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!hydrated || begun.current) return;
    begun.current = true;
    const s = useSpeech.getState()[kind];
    const carryOn = kind === "daily" ? s?.date === today : s?.area === area && s?.date === today && !s.done;
    if (!carryOn) newRound(kind, today, words, area);
  }, [hydrated, kind, today, area, words]);

  const live = session && session.date === today && (kind === "daily" || session.area === area) ? session : null;
  const id = live && !live.done ? live.ids[live.at] : undefined;
  const entry = id ? resolve(id) : null;
  const result = id ? live?.results[id] : undefined;

  // A game that's gone (a word removed since) is skipped.
  useEffect(() => {
    if (live && !live.done && id && !entry && !result) useSpeech.getState().advance(kind);
    if (live && !live.done && live.at >= live.ids.length) useSpeech.getState().finish(kind, null);
  }, [live, id, entry, result, kind]);

  useEffect(() => {
    if (result) nextBtn.current?.focus({ preventScroll: true });
  }, [result]);

  const onAnswer = useCallback(
    (r: Result) => {
      if (id) useSpeech.getState().answer(kind, id, r, today);
    },
    [id, kind, today]
  );

  function next() {
    const st = useSpeech.getState();
    const s = st[kind];
    if (!s) return;
    if (s.at >= s.ids.length - 1) {
      const played = s.ids.map(resolve).flatMap((e) => (e?.kind === "item" ? [e.item] : []));
      st.finish(kind, kind === "daily" ? pickCarry(played, s.results) : null);
    } else {
      st.advance(kind);
    }
    window.scrollTo({ top: 0 });
  }

  if (!hydrated || !live) return <Waiting lines={4} className="mx-auto mt-4 max-w-xl" />;

  if (live.done) {
    return (
      <Summary
        session={live}
        kind={kind}
        area={area}
        resolve={resolve}
        onAgain={() => {
          newRound(kind, today, words, area);
          window.scrollTo({ top: 0 });
        }}
      />
    );
  }

  const label = entry?.kind === "word" ? "One of your words" : entry ? areaOf(entry.item.area)?.name : "";
  const leaveHref = area ? `/play/${area}` : "/play";

  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-10">
        <div className="flex items-baseline justify-between gap-4 text-[13px] text-muted">
          <span>
            {area ? areaOf(area)?.name : "Today’s round"} · {Math.min(live.at + 1, live.ids.length)} of {live.ids.length}
          </span>
          <Link href={leaveHref} className="hover:text-ink">
            Leave
          </Link>
        </div>
        <Marks session={live} />
      </div>

      {entry && (
        <article key={entry.id} data-game={entry.kind === "word" ? "word" : entry.item.kind}>
          {!area && label && <Label as="p" className="mb-4">{label}</Label>}
          {entry.kind === "word" ? (
            <WordGame game={entry.game} done={result} onAnswer={onAnswer} />
          ) : entry.item.kind === "choose" ? (
            <ChooseGame item={entry.item} done={result} onAnswer={onAnswer} />
          ) : entry.item.kind === "order" ? (
            <OrderGame item={entry.item} done={result} onAnswer={onAnswer} />
          ) : entry.item.kind === "mend" ? (
            <MendGame item={entry.item} done={result} onAnswer={onAnswer} />
          ) : (
            <ElevateGame item={entry.item} done={result} onAnswer={onAnswer} />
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

/** The right answer to a game, in a line: what to remember from the ones that got away. */
function answerLine(e: Entry): { lead?: string; answer: string } {
  if (e.kind === "word") return { lead: e.game.meaning, answer: e.game.word };
  const i = e.item;
  switch (i.kind) {
    case "choose":
      return i.prompt ? { answer: i.prompt.replace("___", i.options[0]) } : { lead: i.context, answer: `“${i.options[0]}”` };
    case "order":
      return { lead: `By ${i.scale}`, answer: i.words.join(" → ") };
    case "mend":
      return { answer: mended(i) };
    case "elevate":
      return { lead: `For “${i.plain}”`, answer: `“${i.models[0]}”` };
  }
}

function Summary({
  session,
  kind,
  area,
  resolve,
  onAgain,
}: {
  session: RoundSession;
  kind: RoundKind;
  area?: AreaId;
  resolve: (id: string) => Entry | null;
  onAgain: () => void;
}) {
  const carry = useSpeech((s) => s.carry);
  const stats = useSpeech((s) => s.stats);
  const extra = useSpeech((s) => s.extra);
  const today = todayISODate();
  const results = Object.values(session.results);
  const right = results.filter((r) => r === "right").length;
  const close = results.filter((r) => r === "close").length;
  const missed = session.ids
    .filter((id) => session.results[id] && session.results[id] !== "right")
    .map(resolve)
    .filter((e): e is Entry => Boolean(e));
  const focus = useMemo(() => focusArea(allItems(extra), stats, today), [extra, stats, today]);
  const carrying = kind === "daily" && carry?.date === session.date ? carry.phrase : null;

  const verdict =
    results.length === 0
      ? "Nothing answered this time."
      : right === results.length
        ? "Every one apt."
        : `${right} of ${results.length} apt${close ? `, ${close} nearly` : ""}.`;

  return (
    <div className="mx-auto max-w-xl">
      <p className="text-[13px] text-muted">{area ? areaOf(area)?.name : "Today’s round"}</p>
      <h1 className="mt-2 font-serif text-[2rem] leading-tight tracking-tight text-ink">Round done</h1>
      <p className="mt-2 text-[15px] text-muted">{verdict}</p>

      {carrying && (
        <section className="mt-10 rounded-2xl border border-line px-6 py-5">
          <Label as="h2">To carry into today</Label>
          <p className="mt-2 font-serif text-[1.35rem] leading-snug text-ink">“{carrying}”</p>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
            Find a moment to say it before the day is out. Tomorrow Lexy will ask whether you did.
          </p>
        </section>
      )}

      {missed.length > 0 && (
        <section className="mt-10">
          <Label as="h2">Worth another look</Label>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {missed.map((e) => {
              const a = answerLine(e);
              return (
                <li key={e.id} className="py-4">
                  {a.lead && <p className="text-[14px] leading-relaxed text-muted">{a.lead}</p>}
                  <p className="font-serif text-[17px] leading-snug text-ink">{a.answer}</p>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-[13px] text-muted">These come back tomorrow.</p>
        </section>
      )}

      <div className="mt-10 flex flex-wrap items-center gap-2">
        <Link href={area ? `/play/${area}` : "/play"} className={btn}>
          {area ? `Back to ${areaOf(area)?.name}` : "Back to Play"}
        </Link>
        {kind === "free" ? (
          <button type="button" onClick={onAgain} className={btnQuiet}>
            Another round
          </button>
        ) : (
          <Link href={`/play/round?area=${focus}`} className={btnQuiet}>
            Another round of {areaOf(focus)?.name}
          </Link>
        )}
      </div>
    </div>
  );
}
