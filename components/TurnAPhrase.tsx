"use client";

import { LexyErrorNote } from "@/components/LexyErrorNote";
import { PhraseLadder } from "@/components/PhraseLadder";
import { PageTitle, btn, writingField } from "@/components/ui";
import { findPhraseLadder } from "@/lib/claude";
import { EVERYDAY_PHRASES, PHRASE_GROUPS, everydayLadder, type PhraseGroup } from "@/lib/everydayPhrases";
import { nextSelection, selectedText, tokenize, type PhraseLadderResult, type Selection } from "@/lib/phraseLadder";
import { splitByPhrases } from "@/lib/textMarks";
import { useEffect, useMemo, useRef, useState } from "react";

/** Past this, Lexy needs to be told which words to change. */
const WHOLE_LINE_MAX = 120;

/**
 * Turn a phrase: write the line you said, tap the words that felt worn, and climb from a subtle
 * swap to a Shakespearean flourish. Below, the phrases everyone uses, ready to open.
 */
export function TurnAPhrase() {
  return (
    <div className="mx-auto max-w-xl">
      <PageTitle lede="Write a line you said, tap the words that felt worn, and climb from a subtle swap to a Shakespearean flourish.">
        Turn a phrase
      </PageTitle>
      <YourLine />
      <EverydayPhrases />
    </div>
  );
}

function YourLine() {
  const [line, setLine] = useState("");
  const [sel, setSel] = useState<Selection>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PhraseLadderResult | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const tokens = useMemo(() => tokenize(line), [line]);
  const target = sel ? selectedText(line, tokens, sel[0], sel[1]) : "";
  const trimmed = line.trim();
  const needsTap = !target && trimmed.length > WHOLE_LINE_MAX;
  const canRun = Boolean(trimmed) && !needsTap && !loading;

  useEffect(() => {
    if (result) resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [result]);

  async function run() {
    if (!canRun) return;
    setLoading(true);
    setError(null);
    try {
      setResult(await findPhraseLadder(trimmed, target));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not turn that phrase");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run();
        }}
        className="space-y-5"
      >
        <textarea
          aria-label="Your line"
          value={line}
          onChange={(e) => {
            setLine(e.target.value);
            setSel(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void run();
          }}
          rows={2}
          maxLength={600}
          disabled={loading}
          placeholder="I want this to be a masterpiece for my language."
          className={`resize-none ${writingField}`}
        />

        {tokens.length >= 2 && (
          <div>
            <p className="text-[13px] text-muted">Tap what to change — a second tap takes in the words between.</p>
            <div className="mt-2 flex flex-wrap gap-x-1 gap-y-1" role="group" aria-label="Words in your line">
              {tokens.map((t, i) => {
                const on = sel != null && i >= sel[0] && i <= sel[1];
                return (
                  <button
                    key={`${t.start}-${t.text}`}
                    type="button"
                    aria-pressed={on}
                    disabled={loading}
                    onClick={() => setSel((s) => nextSelection(s, i))}
                    className={`min-h-9 rounded-md px-1.5 font-serif text-[17px] transition-colors ${
                      on ? "bg-ink text-paper" : "text-ink-soft hover:bg-wash"
                    }`}
                  >
                    {t.text}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[13px] text-muted" aria-live="polite">
              {target ? (
                <>
                  Changing <span className="text-ink">“{target}”</span>
                </>
              ) : needsTap ? (
                "Tap the words you want to change."
              ) : (
                "Nothing tapped — Lexy will turn the whole line."
              )}
            </p>
          </div>
        )}

        <button type="submit" disabled={!canRun} className={btn}>
          {loading ? "Climbing…" : "Climb the ladder"}
        </button>
      </form>

      {error && <LexyErrorNote message={error} className="mt-6" />}

      {result && (
        <div ref={resultRef} key={result.target} className="lexy-fade mt-12 scroll-mt-24">
          <h2 className="font-serif text-2xl text-ink">Instead of “{result.target}”</h2>
          {result.sense && <p className="mt-1 text-[15px] italic leading-relaxed text-muted">{result.sense}</p>}
          <div className="mt-6">
            <PhraseLadder ladder={result} keyPrefix="mine" />
          </div>
        </div>
      )}
    </section>
  );
}

function EverydayPhrases() {
  const [group, setGroup] = useState<PhraseGroup | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const shown = EVERYDAY_PHRASES.filter((p) => !group || p.group === group);

  return (
    <section className="mt-16">
      <h2 className="font-serif text-2xl text-ink">Phrases everyone uses</h2>
      <p className="mt-1 text-[15px] leading-relaxed text-muted">The worn ones we all reach for. Open one to see what else you could say.</p>

      <div className="mt-5 flex flex-wrap gap-x-4 gap-y-1" role="group" aria-label="Kinds of phrase">
        {[null, ...PHRASE_GROUPS].map((g) => {
          const on = group === g;
          return (
            <button
              key={g ?? "all"}
              type="button"
              aria-pressed={on}
              onClick={() => setGroup(g)}
              className={`min-h-9 text-sm underline-offset-[6px] transition-colors ${on ? "text-ink underline decoration-1" : "text-muted hover:text-ink"}`}
            >
              {g ?? "All"}
            </button>
          );
        })}
      </div>

      <ul className="mt-3 divide-y divide-line border-y border-line">
        {shown.map((p) => {
          const on = open === p.phrase;
          return (
            <li key={p.phrase}>
              <button
                type="button"
                aria-expanded={on}
                onClick={() => setOpen(on ? null : p.phrase)}
                className="group flex w-full items-baseline justify-between gap-4 py-3.5 text-left"
              >
                <span className="font-serif text-[1.15rem] text-ink group-hover:text-accent">“{p.phrase}”</span>
                <span className="shrink-0 text-[13px] text-muted">{on ? "Close" : !group ? p.group : ""}</span>
              </button>
              {on && (
                <div className="lexy-fade space-y-6 pb-8 pt-1">
                  <p className="font-serif text-[16px] italic leading-relaxed text-muted">
                    {splitByPhrases(p.example, [p.phrase]).map((s, i) =>
                      s.mark == null ? (
                        <span key={i}>{s.text}</span>
                      ) : (
                        <span key={i} className="text-ink-soft underline decoration-bad/50 decoration-wavy decoration-1 underline-offset-[5px]">
                          {s.text}
                        </span>
                      )
                    )}
                  </p>
                  <PhraseLadder ladder={everydayLadder(p)} keyPrefix={p.phrase} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
