"use client";

import { DiscoverNav } from "@/components/DiscoverNav";
import { LexyErrorNote } from "@/components/LexyErrorNote";
import { PageTitle, Waiting, btnQuiet } from "@/components/ui";
import { generateTasteGrid, generateTasteReplacements } from "@/lib/claude";
import { isBlockingLexyError } from "@/lib/lexyApi";
import { wordHref } from "@/lib/search";
import { rememberSense } from "@/lib/senseHints";
import { useLexicon, useTasteGridBatch, useTasteProfile } from "@/lib/store";
import type { TasteGridWord } from "@/lib/types";
import { useHydrated } from "@/lib/useHydrated";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

/** The newest-rated of the given words, to steer the replacements. */
function latestRated(keys: string[]) {
  const words = useLexicon.getState().words;
  const rated = keys.map((k) => words[k]).filter(Boolean);
  rated.sort((a, b) => (b.added ?? "").localeCompare(a.added ?? ""));
  return rated[0] ? { word: rated[0].word, rating: rated[0].rating } : undefined;
}

/**
 * Discover: words chosen for your taste. Open one to read it; rate it there to keep it. Words you
 * rated give way to fresh ones the next time you come back, bent toward what you loved.
 */
export function DiscoverWords() {
  const hydrated = useHydrated();
  const grid = useTasteGridBatch((s) => s.tasteGridBatch);
  const setGrid = useTasteGridBatch((s) => s.setTasteGridBatch);
  const lexicon = useLexicon((s) => s.words);
  const threads = useTasteProfile((s) => s.threads);
  const [loading, setLoading] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useRef(0);

  async function newSet() {
    const id = ++run.current;
    setLoading(true);
    setError(null);
    setGrid([]);
    let painted: TasteGridWord[] = [];
    try {
      const r = await generateTasteGrid(useLexicon.getState().words, undefined, threads, (batch) => {
        if (run.current !== id) return;
        painted = [...painted, ...batch].slice(0, 25);
        setGrid(painted);
      });
      if (run.current === id) setGrid(r.suggestions.length ? r.suggestions : painted);
    } catch (e) {
      if (run.current === id) setError(e instanceof Error ? e.message : "Could not find words just now.");
    } finally {
      if (run.current === id) setLoading(false);
    }
  }

  // First visit: a set of words. Later visits: the rated ones give way to fresh ones.
  useEffect(() => {
    if (!hydrated) return;
    const current = useTasteGridBatch.getState().tasteGridBatch;
    if (!current.length) {
      void newSet();
      return;
    }
    const words = useLexicon.getState().words;
    const rated = current.map((g) => g.word.toLowerCase()).filter((k) => words[k]);
    if (!rated.length) return;

    const id = ++run.current;
    setReplacing(true);
    const keepOut = current.map((g) => g.word);
    const chunks = Array.from({ length: Math.ceil(rated.length / 5) }, (_, i) => rated.slice(i * 5, i * 5 + 5));
    Promise.all(chunks.map((c) => generateTasteReplacements(words, c.length, keepOut, latestRated(c), threads).catch((e: unknown) => {
      if (isBlockingLexyError(e)) throw e;
      return [] as TasteGridWord[];
    })))
      .then((lists) => {
        if (run.current !== id) return;
        const fresh = lists.flat();
        const seen = new Set(keepOut.map((w) => w.toLowerCase()));
        const next: TasteGridWord[] = [];
        for (const g of useTasteGridBatch.getState().tasteGridBatch) {
          if (!words[g.word.toLowerCase()]) {
            next.push(g);
            continue;
          }
          let swap = fresh.shift();
          while (swap && seen.has(swap.word.toLowerCase())) swap = fresh.shift();
          if (swap) {
            seen.add(swap.word.toLowerCase());
            next.push(swap);
          }
        }
        setGrid(next);
      })
      .catch((e: unknown) => {
        if (run.current === id) setError(e instanceof Error ? e.message : "Could not refresh the words.");
      })
      .finally(() => {
        if (run.current === id) setReplacing(false);
      });
    // Once per visit, after hydration.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle lede="Words chosen for your taste. Open one to read it, and rate it to keep it — each rating tunes what comes next.">
        Discover
      </PageTitle>
      <DiscoverNav current="words" />

      {error && <LexyErrorNote message={error} className="mb-8" />}

      {!hydrated || (loading && !grid.length) ? (
        <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
          <Waiting lines={2} />
          <Waiting lines={2} />
          <Waiting lines={2} />
          <Waiting lines={2} />
        </div>
      ) : (
        <ul className="grid gap-x-10 sm:grid-cols-2">
          {grid.map((g) => {
            const kept = lexicon[g.word.toLowerCase()];
            return (
              <li key={g.word} className={`border-t border-line ${replacing && kept ? "opacity-40" : ""}`}>
                <Link
                  href={wordHref(g.word)}
                  onClick={() => rememberSense(g.word, g.definition, "deep_dive")}
                  className="group block py-4"
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="font-serif text-[1.3rem] text-ink group-hover:text-accent">{g.word}</span>
                    {kept && <span className="shrink-0 text-[13px] tabular-nums text-muted">kept · {kept.rating.toFixed(1)}</span>}
                  </span>
                  <span className="mt-0.5 line-clamp-2 block text-sm leading-snug text-muted">{g.definition}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {hydrated && (grid.length > 0 || error) && (
        <div className="mt-10 flex items-center gap-4">
          <button type="button" onClick={() => void newSet()} disabled={loading || replacing} className={btnQuiet}>
            {loading ? "Finding words…" : "A new set"}
          </button>
          {replacing && <span className="text-[13px] text-muted">Making room for new words…</span>}
        </div>
      )}
    </div>
  );
}
