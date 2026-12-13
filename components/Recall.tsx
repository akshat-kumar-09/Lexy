"use client";

import { LexyErrorNote } from "@/components/LexyErrorNote";
import { PageTitle, Waiting, btn, textBtn, writingField } from "@/components/ui";
import { checkRecall } from "@/lib/claude";
import { NOT_FOR_ME_BELOW } from "@/lib/lexyCopy";
import { daysBetween, pickRecall, type RecallVerdict } from "@/lib/recall";
import { useRecall } from "@/lib/recallStore";
import { wordHref } from "@/lib/search";
import { todayISODate, useLexicon } from "@/lib/store";
import { useHydrated } from "@/lib/useHydrated";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

const VERDICT: Record<RecallVerdict, { label: string; tone: string }> = {
  fits: { label: "Fits", tone: "text-good" },
  close: { label: "Nearly", tone: "text-warn" },
  off: { label: "Not quite", tone: "text-bad" },
};

function comesBack(today: string, due: string | undefined): string {
  if (!due) return "";
  const n = daysBetween(today, due);
  if (n <= 1) return "Back tomorrow";
  if (n < 14) return `Back in ${n} days`;
  if (n < 60) return `Back in ${Math.round(n / 7)} weeks`;
  return `Back in ${Math.round(n / 30)} months`;
}

/**
 * Recall: a few kept words come back each day, to be used in a sentence of your own. Lexy reads
 * how each sits, and the ones that fit come back less often.
 */
export function Recall() {
  const hydrated = useHydrated();
  const lexicon = useLexicon((s) => s.words);
  const { memos, session, start, setSentence, finish } = useRecall();
  const today = todayISODate();
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const kept = useMemo(() => Object.values(lexicon).filter((w) => w.rating >= NOT_FOR_ME_BELOW), [lexicon]);
  const keptBefore = kept.filter((w) => (w.added ?? "").slice(0, 10) < today);

  useEffect(() => {
    if (!hydrated || keptBefore.length === 0) return;
    if (session?.date === today) return;
    start(today, pickRecall(Object.values(lexicon), memos, today));
    // A new day, or the first visit: pick once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, today, keptBefore.length, session?.date]);

  const ratings = useMemo(() => Object.fromEntries(kept.map((w) => [w.word.toLowerCase(), w.rating])), [kept]);

  async function check() {
    if (!session || checking) return;
    setChecking(true);
    setError(null);
    try {
      const read = await checkRecall(
        session.items.map((it) => {
          const w = lexicon[it.word.toLowerCase()];
          return { word: it.word, sentence: it.sentence, definition: w?.lexy_definition || w?.definition || "", rating: w?.rating ?? 7 };
        })
      );
      finish(read, ratings);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lexy couldn't read your sentences.");
    } finally {
      setChecking(false);
    }
  }

  const header = (
    <PageTitle lede="A few of your words come back each day. Use each in a sentence of your own — the ones that fit return less often.">
      Recall
    </PageTitle>
  );

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-xl">
        {header}
        <Waiting />
      </div>
    );
  }

  if (keptBefore.length === 0) {
    return (
      <div className="mx-auto max-w-xl">
        {header}
        <p className="font-serif text-[1.2rem] leading-relaxed text-ink-soft">
          {kept.length
            ? "The words you kept today come back from tomorrow."
            : "Nothing to bring back yet. Keep a word you love — rate it on its page — and it starts coming back the next day."}
        </p>
        {!kept.length && (
          <div className="mt-6 flex gap-5">
            <Link href="/" className={textBtn}>
              Look up a word
            </Link>
            <Link href="/discover" className={textBtn}>
              Discover words
            </Link>
          </div>
        )}
      </div>
    );
  }

  if (!session || session.date !== today) {
    return (
      <div className="mx-auto max-w-xl">
        {header}
        <Waiting />
      </div>
    );
  }

  const written = session.items.filter((i) => i.sentence.trim()).length;

  return (
    <div className="mx-auto max-w-xl">
      {header}

      <ol className="space-y-12">
        {session.items.map((it) => {
          const w = lexicon[it.word.toLowerCase()];
          const meaning = w?.lexy_definition || w?.definition;
          const v = it.verdict ? VERDICT[it.verdict] : null;
          return (
            <li key={it.word}>
              <div className="flex items-baseline justify-between gap-4">
                <Link href={wordHref(it.word)} className="font-serif text-[1.75rem] leading-tight text-ink hover:text-accent">
                  {w?.word ?? it.word}
                </Link>
                {session.done && v && <span className={`shrink-0 text-sm ${v.tone}`}>{v.label}</span>}
              </div>
              {meaning && <p className="mt-1 text-[15px] leading-relaxed text-muted">{meaning}</p>}

              {session.done ? (
                <div className="mt-4">
                  {it.sentence.trim() ? (
                    <p className="font-serif text-[1.1rem] italic leading-relaxed text-ink-soft">“{it.sentence.trim()}”</p>
                  ) : (
                    <p className="text-sm text-muted">Left for another day.</p>
                  )}
                  {it.note && <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{it.note}</p>}
                  {it.sentence.trim() && (
                    <p className="mt-2 text-[13px] text-muted">{comesBack(today, memos[it.word.toLowerCase()]?.due)}</p>
                  )}
                </div>
              ) : (
                <textarea
                  aria-label={`A sentence with “${it.word}”`}
                  value={it.sentence}
                  onChange={(e) => setSentence(it.word, e.target.value)}
                  rows={2}
                  disabled={checking}
                  placeholder={`A sentence of your own with “${w?.word ?? it.word}”…`}
                  className={`mt-4 resize-none ${writingField}`}
                />
              )}
            </li>
          );
        })}
      </ol>

      {error && <LexyErrorNote message={error} className="mt-8" />}

      {session.done ? (
        <div className="mt-14 border-t border-line pt-8">
          <p className="font-serif text-lg text-ink">That&apos;s today&apos;s recall.</p>
          <p className="mt-1 text-sm text-muted">More of your words come back tomorrow.</p>
        </div>
      ) : (
        <div className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-3">
          <button type="button" onClick={() => void check()} disabled={!written || checking} className={btn}>
            {checking ? "Reading your sentences…" : "See how they sit"}
          </button>
          {written > 0 && !checking && (
            <button type="button" onClick={() => finish(session.items, ratings)} className={textBtn}>
              Save without checking
            </button>
          )}
        </div>
      )}
    </div>
  );
}
