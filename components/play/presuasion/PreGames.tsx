"use client";

import { Feedback, LineGame, Option, useNumberKeys, type GameProps, type OptionState } from "@/components/play/games";
import { judgeOpening } from "@/lib/claude";
import { PRE_VERDICT_LABEL, shuffledWays } from "@/lib/presuasion/engine";
import { principleOf } from "@/lib/presuasion/ideas";
import type { OpenItem, OpenerItem, PrincipleId } from "@/lib/presuasion/types";
import type { Result } from "@/lib/speech/types";
import { useCallback, useMemo, useState } from "react";

function Idea({ id, lead }: { id: PrincipleId; lead: string }) {
  const p = principleOf(id);
  if (!p) return null;
  return (
    <p className="mt-3 text-[13px] text-muted">
      {lead} · <span className="text-ink">{p.name}</span>
    </p>
  );
}

/** A tricky situation and a few ways to begin: pick the best way in, then see why it works. */
export function OpenerGame({ item, done, onAnswer }: GameProps<OpenerItem>) {
  const { ways, answer } = useMemo(() => shuffledWays(item), [item]);
  const [picked, setPicked] = useState<number | null>(null);
  const answered = picked !== null || done !== undefined;
  const result: Result | undefined = picked !== null ? (picked === answer ? "right" : "wrong") : done;

  const pick = useCallback(
    (i: number) => {
      if (picked !== null || done !== undefined) return;
      setPicked(i);
      onAnswer(i === answer ? "right" : "wrong");
    },
    [picked, done, answer, onAnswer]
  );
  useNumberKeys(ways.length, pick, !answered);

  const best = ways[answer];
  const yours = picked !== null && picked !== answer ? ways[picked] : null;
  const others = ways.filter((_, i) => i !== answer && i !== picked);

  return (
    <div>
      <p className="font-serif text-[1.35rem] leading-snug text-ink">{item.situation}</p>
      <p className="mt-6 text-[15px] text-ink-soft">How would you begin?</p>
      <ul className="mt-4 space-y-2">
        {ways.map((w, i) => {
          const state: OptionState = !answered ? "idle" : i === answer ? "answer" : i === picked ? "missed" : "rest";
          return (
            <li key={w.line}>
              <Option n={i + 1} state={state} serif answerLabel="Best way in" onClick={() => pick(i)}>
                “{w.line}”
              </Option>
            </li>
          );
        })}
      </ul>
      {result && (
        <Feedback result={result} head={result === "right" ? "A good way in." : "There’s a better way in."}>
          {yours && (
            <p className="mb-3">
              <span className="text-ink">Yours: </span>
              {yours.note}
            </p>
          )}
          <p>
            {yours && <span className="text-ink">The better way in: </span>}
            {best.note}
          </p>
          <Idea id={item.principle} lead="The idea" />
          {others.length > 0 && (
            <details className="mt-5">
              <summary className="cursor-pointer text-[13px] text-muted hover:text-ink">
                Why the {others.length === 1 ? "other one misses" : "others miss"}
              </summary>
              <ul className="mt-3 space-y-3">
                {others.map((w) => (
                  <li key={w.line}>
                    <span className="block font-serif text-[16px] leading-snug text-ink">“{w.line}”</span>
                    <span className="block text-[14px] leading-relaxed text-muted">{w.note}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </Feedback>
      )}
    </div>
  );
}

/** A tricky situation to begin in your own words; Lexy reads the opening. */
export function OpenGame({ item, done, onAnswer }: GameProps<OpenItem>) {
  const judge = useCallback((attempt: string) => judgeOpening(item, attempt), [item]);
  return (
    <LineGame
      done={done}
      onAnswer={onAnswer}
      ask="How would you begin? Just the first line or two, before the conversation itself."
      models={item.models}
      modelsTitle="Ways to begin"
      otherModelsTitle="Other ways to begin"
      labels={PRE_VERDICT_LABEL}
      judge={judge}
      afterNote={(j) => (j.principle ? <Idea id={j.principle} lead="The idea you reached for" /> : null)}
      signInTo="/play/presuasion"
      shownNote="Read them aloud once. Next time, begin in your own words."
    >
      <p className="font-serif text-[1.35rem] leading-snug text-ink">{item.situation}</p>
      <p className="mt-3 max-w-prose text-[15px] leading-relaxed text-muted">{item.aim}</p>
    </LineGame>
  );
}
