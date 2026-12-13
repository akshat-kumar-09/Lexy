"use client";

import { KeepWord } from "@/components/KeepWord";
import { RUNGS, type LadderOption, type PhraseLadderResult } from "@/lib/phraseLadder";
import { useLexicon } from "@/lib/store";
import { splitByPhrases } from "@/lib/textMarks";
import { useId, useState } from "react";

/**
 * A ladder of substitutes, subtle at the foot and Shakespearean at the top. Open one to see it in
 * the line, copy it, or rate it to keep it.
 */
export function PhraseLadder({ ladder, keyPrefix }: { ladder: PhraseLadderResult; keyPrefix: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const lexicon = useLexicon((s) => s.words);

  return (
    <ol className="space-y-7">
      {ladder.rungs.map((rung) => {
        const def = RUNGS.find((r) => r.id === rung.level);
        if (!def) return null;
        return (
          <li key={rung.level}>
            <p className="text-[13px] text-muted">
              <span className="font-medium text-ink-soft">{def.label}</span> · {def.hint.toLowerCase()}
            </p>
            <ul className="mt-2 divide-y divide-line border-y border-line">
              {rung.options.map((o) => {
                const key = `${keyPrefix}|${o.text.toLowerCase()}`;
                const on = open === key;
                const kept = lexicon[o.text.toLowerCase()];
                return (
                  <li key={key}>
                    <button
                      type="button"
                      aria-expanded={on}
                      onClick={() => setOpen(on ? null : key)}
                      className="group flex w-full items-baseline justify-between gap-4 py-3 text-left"
                    >
                      <span className="min-w-0">
                        <span className="font-serif text-[1.15rem] leading-snug text-ink group-hover:text-accent">{o.text}</span>
                        {o.note && <span className="ml-3 text-sm text-muted">{o.note}</span>}
                      </span>
                      <span className="shrink-0 text-[13px] tabular-nums text-muted">
                        {kept ? `kept · ${kept.rating.toFixed(1)}` : on ? "Close" : ""}
                      </span>
                    </button>
                    {on && <OptionDetail option={o} target={ladder.target} />}
                  </li>
                );
              })}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}

function OptionDetail({ option, target }: { option: LadderOption; target: string }) {
  const [copied, setCopied] = useState(false);
  const sentenceId = `phrase-sentence-${useId()}`;
  const shown = option.line || option.text;

  async function copy() {
    try {
      await navigator.clipboard.writeText(shown);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* select-and-copy still works */
    }
  }

  return (
    <div className="lexy-fade space-y-6 pb-6 pt-1">
      {option.line && (
        <div className="flex items-start justify-between gap-4">
          <p className="font-serif text-[17px] leading-relaxed text-ink-soft">
            {splitByPhrases(option.line, [option.text]).map((s, i) =>
              s.mark == null ? (
                <span key={i}>{s.text}</span>
              ) : (
                <mark key={i} className="bg-accent/15 px-0.5 text-ink">
                  {s.text}
                </mark>
              )
            )}
          </p>
          <button type="button" onClick={() => void copy()} className="shrink-0 text-[13px] text-muted hover:text-ink">
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      )}
      <KeepWord
        sentenceId={sentenceId}
        label={`Rate “${option.text}” to keep it`}
        base={{
          word: option.text,
          pronunciation: "",
          part_of_speech: /\s/.test(option.text) ? "phrase" : "",
          definition: [option.note, `in place of “${target}”`].filter(Boolean).join(" — "),
          example: option.line ?? "",
          origin: "",
          source: "phrases",
        }}
      />
    </div>
  );
}
