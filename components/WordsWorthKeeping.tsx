"use client";

import { Label } from "@/components/ui";
import { wordHref } from "@/lib/search";
import { rememberSense } from "@/lib/senseHints";
import { useLexicon } from "@/lib/store";
import type { WordSource } from "@/lib/types";
import Link from "next/link";

export interface WorthKeeping {
  word: string;
  definition: string;
  /** Why this word, here — optional. */
  why?: string;
}

/**
 * Words a feature reached for. Each opens its own page, where it's read in full and can be kept —
 * the page remembers which feature it came from.
 */
export function WordsWorthKeeping({
  words,
  source,
  title = "Words worth keeping",
}: {
  words: WorthKeeping[];
  source: WordSource;
  title?: string;
}) {
  const lexicon = useLexicon((s) => s.words);
  if (!words.length) return null;
  return (
    <section>
      <Label className="mb-2">{title}</Label>
      <ul className="divide-y divide-line border-y border-line">
        {words.map((w) => {
          const kept = lexicon[w.word.toLowerCase()];
          return (
            <li key={w.word}>
              <Link
                href={wordHref(w.word)}
                onClick={() => rememberSense(w.word, w.definition, source)}
                className="group block py-3.5"
              >
                <span className="flex items-baseline justify-between gap-4">
                  <span className="font-serif text-[1.25rem] text-ink group-hover:text-accent">{w.word}</span>
                  {kept && <span className="shrink-0 text-[13px] tabular-nums text-muted">kept · {kept.rating.toFixed(1)}</span>}
                </span>
                <span className="mt-0.5 block text-[15px] leading-snug text-ink-soft">{w.definition}</span>
                {w.why && <span className="mt-1 block text-sm italic leading-snug text-muted">{w.why}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
