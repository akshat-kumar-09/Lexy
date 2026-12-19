"use client";

import { LexyErrorNote } from "@/components/LexyErrorNote";
import { PronounceButton } from "@/components/PronounceButton";
import { useDictation } from "@/components/play/useDictation";
import { Label, Waiting, btn, btnQuiet, textBtn, writingField } from "@/components/ui";
import { judgeLine } from "@/lib/claude";
import { isSignInNeeded } from "@/lib/lexyApi";
import { wordHref } from "@/lib/search";
import { VERDICT_LABEL, isSlip, mended, shuffledChoice, tokens, verdictResult, type WordChoice } from "@/lib/speech/engine";
import { seededShuffle } from "@/lib/speech/hash";
import type { ChooseItem, ElevateItem, Judgement, MendItem, OrderItem, Result, Verdict } from "@/lib/speech/types";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

/**
 * The games of Play. Each shows one item, takes one answer, and then explains it. `done` is the
 * answer already given (a round picked up again later), shown as the solution.
 */
export interface GameProps<T> {
  item: T;
  done?: Result;
  onAnswer: (result: Result) => void;
}

const isWord = (s: string) => /^[a-z][a-z'-]*$/i.test(s.trim());

export function Feedback({ result, head: said, children }: { result: Result; head?: string; children: React.ReactNode }) {
  const head = said ?? (result === "right" ? "Apt." : result === "close" ? "Nearly." : "Not quite.");
  const tone = result === "right" ? "text-good" : result === "close" ? "text-warn" : "text-bad";
  return (
    <div className="mt-8" role="status">
      <p className={`text-sm font-medium ${tone}`}>{head}</p>
      <div className="mt-1 max-w-prose text-[15px] leading-relaxed text-ink-soft">{children}</div>
    </div>
  );
}

/** Number keys pick an option, as long as nobody's typing. */
export function useNumberKeys(count: number, onPick: (i: number) => void, active: boolean) {
  useEffect(() => {
    if (!active) return;
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
      const el = e.target as HTMLElement | null;
      if (el?.closest?.("input, textarea, [contenteditable='true']")) return;
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= count) {
        e.preventDefault();
        onPick(n - 1);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [count, onPick, active]);
}

export type OptionState = "idle" | "answer" | "missed" | "rest";

export function Option({
  n,
  state,
  serif,
  answerLabel = "Apt",
  onClick,
  children,
}: {
  n: number;
  state: OptionState;
  serif?: boolean;
  answerLabel?: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  const tone =
    state === "idle"
      ? "border-line bg-raised text-ink hover:border-muted"
      : state === "answer"
        ? "border-good/50 bg-raised text-ink"
        : state === "missed"
          ? "border-bad/40 text-muted"
          : "border-line/70 text-muted/80";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={state !== "idle"}
      className={`flex w-full items-baseline gap-3 rounded-xl border px-4 py-3 text-left transition-colors disabled:cursor-default ${tone} ${
        serif ? "font-serif text-[17px] leading-snug" : "text-[16px]"
      }`}
    >
      <span className="w-4 shrink-0 font-sans text-[12px] tabular-nums text-muted">{n}</span>
      <span className="min-w-0 flex-1">{children}</span>
      {state === "answer" && <span className="shrink-0 font-sans text-[12px] text-good">{answerLabel}</span>}
      {state === "missed" && <span className="shrink-0 font-sans text-[12px] text-bad">Your pick</span>}
    </button>
  );
}

function Blank({ prompt, fill }: { prompt: string; fill: string | null }) {
  const [before, ...rest] = prompt.split("___");
  return (
    <>
      {before}
      {fill ? (
        <span className="text-good">{fill}</span>
      ) : (
        <span className="mx-0.5 inline-block w-[4.5ch] translate-y-[-0.2em] border-b border-ink/40 align-baseline">
          <span className="sr-only">blank</span>
        </span>
      )}
      {rest.join("___")}
    </>
  );
}

/* ---------- Choose the apt one ---------- */

export function ChooseGame({ item, done, onAnswer }: GameProps<ChooseItem>) {
  const { options, answer } = useMemo(() => shuffledChoice(item), [item]);
  const [picked, setPicked] = useState<number | null>(null);
  const answered = picked !== null || done !== undefined;
  const result: Result | undefined = picked !== null ? (picked === answer ? "right" : "wrong") : done;
  const lines = !item.prompt;

  const pick = useCallback(
    (i: number) => {
      if (picked !== null || done !== undefined) return;
      setPicked(i);
      onAnswer(i === answer ? "right" : "wrong");
    },
    [picked, done, answer, onAnswer]
  );
  useNumberKeys(options.length, pick, !answered);

  const right = options[answer];
  return (
    <div>
      {item.context && <p className="max-w-prose text-[15px] leading-relaxed text-muted">{item.context}</p>}
      <p className="mt-3 font-serif text-[1.55rem] leading-snug text-ink">
        {item.prompt ? <Blank prompt={item.prompt} fill={answered ? right : null} /> : "What would you say?"}
      </p>
      <ul className="mt-8 space-y-2">
        {options.map((o, i) => {
          const state: OptionState = !answered ? "idle" : i === answer ? "answer" : i === picked ? "missed" : "rest";
          return (
            <li key={o}>
              <Option n={i + 1} state={state} serif={lines} onClick={() => pick(i)}>
                {lines ? `“${o}”` : o}
              </Option>
            </li>
          );
        })}
      </ul>
      {result && (
        <Feedback result={result}>
          <p>{item.why}</p>
          {!lines && isWord(right) && (
            <Link href={wordHref(right)} className={`${textBtn} mt-2`}>
              More on “{right}”
            </Link>
          )}
        </Feedback>
      )}
    </div>
  );
}

/* ---------- One of your words ---------- */

export function WordGame({ game, done, onAnswer }: { game: WordChoice; done?: Result; onAnswer: (r: Result) => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  const answered = picked !== null || done !== undefined;
  const result: Result | undefined = picked !== null ? (picked === game.answer ? "right" : "wrong") : done;

  const pick = useCallback(
    (i: number) => {
      if (picked !== null || done !== undefined) return;
      setPicked(i);
      onAnswer(i === game.answer ? "right" : "wrong");
    },
    [picked, done, game.answer, onAnswer]
  );
  useNumberKeys(game.options.length, pick, !answered);

  return (
    <div>
      <p className="text-[15px] text-muted">Which of your words means…</p>
      <p className="mt-3 font-serif text-[1.55rem] leading-snug text-ink">{game.meaning}</p>
      <ul className="mt-8 space-y-2">
        {game.options.map((o, i) => {
          const state: OptionState = !answered ? "idle" : i === game.answer ? "answer" : i === picked ? "missed" : "rest";
          return (
            <li key={o}>
              <Option n={i + 1} state={state} serif onClick={() => pick(i)}>
                {o}
              </Option>
            </li>
          );
        })}
      </ul>
      {result && (
        <Feedback result={result}>
          <p>
            It’s <span className="font-serif text-[17px] text-ink">{game.word}</span>, one you kept.
          </p>
          <Link href={wordHref(game.word)} className={`${textBtn} mt-2`}>
            Open “{game.word}”
          </Link>
        </Feedback>
      )}
    </div>
  );
}

/* ---------- Order by strength ---------- */

export function OrderGame({ item, done, onAnswer }: GameProps<OrderItem>) {
  const shuffled = useMemo(() => {
    const s = seededShuffle(item.words, item.id);
    // Never hand them the answer.
    return s.every((w, i) => w === item.words[i]) ? [...s.slice(1), s[0]] : s;
  }, [item]);
  const [placed, setPlaced] = useState<number[]>([]);
  const [result, setResult] = useState<Result | undefined>(done);
  const answered = result !== undefined;

  function place(i: number) {
    if (answered || placed.includes(i)) return;
    const next = [...placed, i];
    setPlaced(next);
    if (next.length === shuffled.length) {
      const right = next.every((k, at) => shuffled[k] === item.words[at]);
      const r: Result = right ? "right" : "wrong";
      setResult(r);
      onAnswer(r);
    }
  }

  const sequence = answered && !placed.length ? [] : placed.map((k) => shuffled[k]);
  return (
    <div>
      <p className="text-[15px] text-muted">Tap them in order of {item.scale}, least first.</p>
      <p className="mt-4 flex min-h-[2.4rem] flex-wrap items-baseline gap-x-2 gap-y-1 font-serif text-[1.55rem] leading-snug text-ink" aria-live="polite">
        {sequence.length === 0 && !answered && <span className="text-muted/60">…</span>}
        {sequence.map((w, i) => (
          <span key={w} className="flex items-baseline gap-2">
            {i > 0 && <span className="text-[1rem] text-muted">→</span>}
            <span>{w}</span>
          </span>
        ))}
      </p>
      {!answered && (
        <>
          <div className="mt-8 flex flex-wrap gap-2">
            {shuffled.map((w, i) => (
              <button
                key={w}
                type="button"
                onClick={() => place(i)}
                disabled={placed.includes(i)}
                className="min-h-11 rounded-full border border-line bg-raised px-5 font-serif text-[17px] text-ink transition-colors hover:border-muted disabled:opacity-25"
              >
                {w}
              </button>
            ))}
          </div>
          {placed.length > 0 && (
            <button type="button" onClick={() => setPlaced((p) => p.slice(0, -1))} className={`${textBtn} mt-3`}>
              Undo
            </button>
          )}
        </>
      )}
      {result && (
        <Feedback result={result}>
          {result !== "right" && (
            <p className="mb-2 font-serif text-[17px] text-ink">{item.words.join(" → ")}</p>
          )}
          <p>{item.why}</p>
        </Feedback>
      )}
    </div>
  );
}

/* ---------- Spot the slip ---------- */

export function MendGame({ item, done, onAnswer }: GameProps<MendItem>) {
  const toks = useMemo(() => tokens(item.sentence), [item]);
  const [tapped, setTapped] = useState<number | null>(null);
  const result: Result | undefined = tapped !== null ? (isSlip(item, toks[tapped]) ? "right" : "wrong") : done;
  const answered = result !== undefined;

  function tap(i: number) {
    if (answered) return;
    setTapped(i);
    onAnswer(isSlip(item, toks[i]) ? "right" : "wrong");
  }

  return (
    <div>
      <p className="text-[15px] text-muted">One word or phrase here is a slip. Tap it.</p>
      <p className="mt-4 flex flex-wrap gap-x-1.5 gap-y-1 font-serif text-[1.55rem] leading-snug text-ink">
        {toks.map((t, i) => {
          const slip = isSlip(item, t);
          const tone = !answered
            ? "hover:bg-wash"
            : slip
              ? "text-bad line-through decoration-bad/60"
              : i === tapped
                ? "underline decoration-muted underline-offset-4"
                : "";
          return (
            <button
              key={`${t.start}`}
              type="button"
              onClick={() => tap(i)}
              disabled={answered}
              className={`-mx-0.5 rounded px-0.5 transition-colors disabled:cursor-default ${tone}`}
            >
              {t.text}
            </button>
          );
        })}
      </p>
      {result && (
        <Feedback result={result}>
          <p className="mb-2 font-serif text-[17px] text-ink">{mended(item)}</p>
          <p>{item.why}</p>
        </Feedback>
      )}
    </div>
  );
}

/* ---------- Say it in your own words ---------- */

const VERDICT_TONE: Record<Verdict, string> = {
  elegant: "text-good",
  apt: "text-good",
  almost: "text-warn",
  not_yet: "text-bad",
};

function ModelLines({ lines, title }: { lines: string[]; title: string }) {
  return (
    <div className="mt-8">
      <Label as="h3">{title}</Label>
      <ul className="mt-2 space-y-1">
        {lines.map((m) => (
          <li key={m} className="flex items-center gap-1">
            <span className="font-serif text-[17px] leading-snug text-ink">“{m}”</span>
            <PronounceButton word={m} label="Hear it" />
          </li>
        ))}
      </ul>
    </div>
  );
}

type Phase = "write" | "judging" | "judged" | "compare" | "shown";

/**
 * A game where they say something of their own, aloud or typed, and Lexy reads it. Without Lexy
 * (signed out, or a hiccup) they compare their line with good ones and rate it themselves.
 */
export function LineGame<J extends Judgement>({
  done,
  onAnswer,
  children,
  ask,
  models,
  modelsTitle,
  otherModelsTitle,
  labels,
  judge,
  afterNote,
  signInTo,
  shownNote,
}: {
  done?: Result;
  onAnswer: (result: Result) => void;
  /** The situation, above the ask. */
  children: React.ReactNode;
  ask: string;
  models: string[];
  modelsTitle: string;
  otherModelsTitle: string;
  labels: Record<Verdict, string>;
  judge: (attempt: string) => Promise<J>;
  afterNote?: (j: J) => React.ReactNode;
  /** Where sign-in brings them back to. */
  signInTo: string;
  shownNote: string;
}) {
  const [line, setLine] = useState("");
  const [phase, setPhase] = useState<Phase>(done ? "shown" : "write");
  const [judgement, setJudgement] = useState<J | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [rated, setRated] = useState<Result | undefined>(done);
  const box = useRef<HTMLTextAreaElement>(null);
  const dictation = useDictation(setLine);

  useEffect(() => {
    if (phase === "write") box.current?.focus({ preventScroll: true });
  }, [phase]);

  async function hear() {
    const attempt = line.trim();
    if (!attempt || phase !== "write") return;
    dictation.stop();
    setPhase("judging");
    setProblem(null);
    try {
      const j = await judge(attempt);
      setJudgement(j);
      setPhase("judged");
      const r = verdictResult(j.verdict);
      setRated(r);
      onAnswer(r);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Lexy couldn't read that just now.");
      setPhase("compare");
    }
  }

  function showMe() {
    dictation.stop();
    setPhase("shown");
    setRated("wrong");
    onAnswer("wrong");
  }

  function rate(r: Result) {
    setRated(r);
    setPhase("shown");
    onAnswer(r);
  }

  const polishedDiffers =
    judgement && judgement.polished && judgement.polished.toLowerCase().replace(/\W+/g, "") !== line.toLowerCase().replace(/\W+/g, "");

  return (
    <div>
      {children}
      <p className="mt-6 text-[15px] text-ink-soft">{ask}</p>

      {phase === "write" && (
        <form
          className="mt-4"
          onSubmit={(e) => {
            e.preventDefault();
            void hear();
          }}
        >
          <textarea
            ref={box}
            value={line}
            onChange={(e) => setLine(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void hear();
              }
            }}
            rows={2}
            maxLength={600}
            placeholder={dictation.supported ? "Type it, or tap the microphone and say it" : "Your line"}
            aria-label="Your line"
            className={`${writingField} resize-none`}
          />
          {dictation.problem && <p className="mt-2 text-sm text-bad">{dictation.problem}</p>}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="submit" className={btn} disabled={!line.trim()}>
              Hear what Lexy thinks
            </button>
            {dictation.supported && (
              <button
                type="button"
                onClick={dictation.listening ? dictation.stop : dictation.start}
                aria-pressed={dictation.listening}
                className={`${btnQuiet} ${dictation.listening ? "border-accent text-accent" : ""}`}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                  <rect x="9" y="3.5" width="6" height="11" rx="3" />
                  <path d="M6 11.5a6 6 0 0 0 12 0M12 17.5v3" strokeLinecap="round" />
                </svg>
                {dictation.listening ? "Listening…" : "Say it"}
              </button>
            )}
            <button type="button" onClick={showMe} className={`${textBtn} ml-auto`}>
              Show me
            </button>
          </div>
        </form>
      )}

      {phase !== "write" && line.trim() && (
        <div className="mt-4 border-l-2 border-line pl-4">
          <p className="text-[13px] text-muted">You said</p>
          <p className="font-serif text-[17px] leading-snug text-ink">“{line.trim()}”</p>
        </div>
      )}

      {phase === "judging" && <Waiting lines={2} className="mt-8 max-w-md" />}

      {phase === "judged" && judgement && (
        <div className="mt-8" role="status">
          <p className={`text-sm font-medium ${VERDICT_TONE[judgement.verdict]}`}>{labels[judgement.verdict]}.</p>
          {judgement.note && <p className="mt-1 max-w-prose text-[15px] leading-relaxed text-ink-soft">{judgement.note}</p>}
          {afterNote?.(judgement)}
          {polishedDiffers && (
            <div className="mt-5">
              <Label as="h3">Polished</Label>
              <p className="mt-1 font-serif text-[17px] leading-snug text-ink">“{judgement.polished}”</p>
            </div>
          )}
          <ModelLines lines={models} title={otherModelsTitle} />
        </div>
      )}

      {phase === "compare" && (
        <div className="mt-8">
          {problem && isSignInNeeded(problem) ? (
            <p className="text-sm leading-relaxed text-muted">
              <Link href={`/sign-in?redirect_url=${encodeURIComponent(signInTo)}`} className="text-ink underline underline-offset-4">
                Sign in
              </Link>{" "}
              and Lexy will read your lines for you. For now, compare yours with these.
            </p>
          ) : (
            problem && <LexyErrorNote message={`${problem} Compare yours with these for now.`} />
          )}
          <ModelLines lines={models} title={modelsTitle} />
          <p className="mt-8 text-[15px] text-ink-soft">How does yours compare?</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={btnQuiet} onClick={() => rate("right")}>
              As good
            </button>
            <button type="button" className={btnQuiet} onClick={() => rate("close")}>
              Close
            </button>
            <button type="button" className={btnQuiet} onClick={() => rate("wrong")}>
              Not yet
            </button>
          </div>
        </div>
      )}

      {phase === "shown" && (
        <>
          {rated === "wrong" && !line.trim() && <p className="mt-8 text-sm text-muted">{shownNote}</p>}
          <ModelLines lines={models} title={modelsTitle} />
        </>
      )}
    </div>
  );
}

/* ---------- Say it better ---------- */

export function ElevateGame({ item, done, onAnswer }: GameProps<ElevateItem>) {
  const judge = useCallback((attempt: string) => judgeLine(item, attempt), [item]);
  return (
    <LineGame
      done={done}
      onAnswer={onAnswer}
      ask="Say it better: apt, exact, and natural to say aloud."
      models={item.models}
      modelsTitle="Ways to say it"
      otherModelsTitle="Other ways to say it"
      labels={VERDICT_LABEL}
      judge={judge}
      signInTo="/play"
      shownNote="Read them aloud once. Next time it’s yours to say."
    >
      <p className="max-w-prose text-[15px] leading-relaxed text-muted">{item.context}</p>
      <p className="mt-3 font-serif text-[1.55rem] leading-snug text-ink">“{item.plain}”</p>
    </LineGame>
  );
}
