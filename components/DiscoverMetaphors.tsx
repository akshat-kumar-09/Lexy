"use client";

import { DiscoverNav } from "@/components/DiscoverNav";
import { KeepWord } from "@/components/KeepWord";
import { LexyErrorNote } from "@/components/LexyErrorNote";
import { Label, PageTitle, Waiting, btnQuiet } from "@/components/ui";
import { generateMetaphorGrid } from "@/lib/claude";
import { todayISODate, useLexicon, useTasteProfile } from "@/lib/store";
import type { MetaphorGridItem } from "@/lib/types";
import { useHydrated } from "@/lib/useHydrated";
import { useEffect, useId, useRef, useState } from "react";

/** Twelve images a day, chosen for your taste. Open one to read it in full and keep it. */
export function DiscoverMetaphors() {
  const hydrated = useHydrated();
  const history = useLexicon((s) => s.metaphor_history);
  const appendMetaphor = useLexicon((s) => s.appendMetaphor);
  const lexicon = useLexicon((s) => s.words);
  const threads = useTasteProfile((s) => s.threads);
  const today = todayISODate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const run = useRef(0);

  const list = hydrated ? (history.find((h) => h.date === today)?.suggestions ?? []) : [];

  async function gather() {
    const id = ++run.current;
    setLoading(true);
    setError(null);
    setOpen(null);
    try {
      const words = useLexicon.getState().words;
      const kept = Object.values(words).filter((w) => w.source === "metaphor").map((w) => w.word);
      const shown = useLexicon.getState().metaphor_history.find((h) => h.date === today)?.suggestions.map((s) => s.metaphor) ?? [];
      let painted: MetaphorGridItem[] = [];
      const g = await generateMetaphorGrid(words, threads, [...new Set([...kept, ...shown])], (batch) => {
        if (run.current !== id) return;
        painted = [...painted, ...batch];
        appendMetaphor({ date: today, suggestions: painted });
      });
      if (run.current === id && g.suggestions.length) appendMetaphor({ date: today, suggestions: g.suggestions });
    } catch (e) {
      if (run.current === id) setError(e instanceof Error ? e.message : "Could not find metaphors just now.");
    } finally {
      if (run.current === id) setLoading(false);
    }
  }

  useEffect(() => {
    if (!hydrated) return;
    const todays = useLexicon.getState().metaphor_history.find((h) => h.date === today);
    if (!todays || todays.suggestions.length < 12) void gather();
    // Once a day, after hydration.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, today]);

  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle lede="Twelve images a day, chosen for your taste. Open one to see it at work, and rate it to keep it.">Discover</PageTitle>
      <DiscoverNav current="metaphors" />

      {error && <LexyErrorNote message={error} className="mb-8" />}

      {!hydrated || (loading && !list.length) ? (
        <div className="space-y-8">
          <Waiting lines={2} />
          <Waiting lines={2} />
          <Waiting lines={2} />
        </div>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {list.map((m) => {
            const on = open === m.metaphor;
            const kept = lexicon[m.metaphor.toLowerCase()];
            return (
              <li key={m.metaphor}>
                <button
                  type="button"
                  aria-expanded={on}
                  onClick={() => setOpen(on ? null : m.metaphor)}
                  className="group block w-full py-4 text-left"
                >
                  <span className="flex items-baseline justify-between gap-4">
                    <span className="font-serif text-[1.3rem] leading-snug text-ink group-hover:text-accent">{m.metaphor}</span>
                    {kept && <span className="shrink-0 text-[13px] tabular-nums text-muted">kept · {kept.rating.toFixed(1)}</span>}
                  </span>
                  {!on && <span className="mt-0.5 line-clamp-1 block text-sm text-muted">{m.unpacking}</span>}
                </button>
                {on && <MetaphorDetail m={m} />}
              </li>
            );
          })}
        </ul>
      )}

      {hydrated && (list.length > 0 || error) && (
        <button type="button" onClick={() => void gather()} disabled={loading} className={`mt-10 ${btnQuiet}`}>
          {loading ? "Finding images…" : "A new set"}
        </button>
      )}
    </div>
  );
}

function MetaphorDetail({ m }: { m: MetaphorGridItem }) {
  const sentenceId = `metaphor-sentence-${useId()}`;
  return (
    <div className="lexy-fade space-y-7 pb-8">
      <p className="text-[16px] leading-relaxed text-ink-soft">{m.unpacking}</p>
      {m.image_strength && (
        <div>
          <Label as="h3" className="mb-1">
            Why it lands
          </Label>
          <p className="text-[15px] leading-relaxed text-ink-soft">{m.image_strength}</p>
        </div>
      )}
      {m.example_sentences?.length > 0 && (
        <div>
          <Label as="h3" className="mb-2">
            At work
          </Label>
          <ul className="space-y-2">
            {m.example_sentences.map((ex, i) => (
              <li key={i} className="font-serif text-[1.05rem] italic leading-relaxed text-ink-soft">
                “{ex}”
              </li>
            ))}
          </ul>
        </div>
      )}
      {m.why_for_you && <p className="text-sm italic leading-relaxed text-muted">{m.why_for_you}</p>}
      <KeepWord
        key={m.metaphor}
        label={`Rate “${m.metaphor}” to keep it`}
        sentenceId={sentenceId}
        base={{
          word: m.metaphor,
          pronunciation: "",
          part_of_speech: "metaphor",
          definition: [m.unpacking, m.image_strength].filter(Boolean).join("\n\n") || m.unpacking,
          example: m.example_sentences?.[0] ?? "",
          origin: m.image_strength ?? "",
          source: "metaphor",
        }}
      />
    </div>
  );
}
