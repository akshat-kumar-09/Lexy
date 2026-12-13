"use client";

import { LexyErrorNote } from "@/components/LexyErrorNote";
import { PronounceButton } from "@/components/PronounceButton";
import { RateBar } from "@/components/RateBar";
import { SentenceCapture } from "@/components/SentenceCapture";
import { IPA, Label, Waiting, textBtn } from "@/components/ui";
import { isSignInNeeded } from "@/lib/lexyApi";
import { NOT_FOR_ME_BELOW } from "@/lib/lexyCopy";
import { wordHref } from "@/lib/search";
import { senseFor, sourceFor } from "@/lib/senseHints";
import { todayISODate, useLexicon, useTasteGridBatch } from "@/lib/store";
import type { DeepDiveResult, LexiconWord, TasteGridWord } from "@/lib/types";
import { useHydrated } from "@/lib/useHydrated";
import { buildLexiconEntry } from "@/lib/wordEntry";
import { isCompleteStory } from "@/lib/wordStory";
import { fetchWordStory } from "@/lib/wordStoryClient";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

const NO_WORDS: Record<string, LexiconWord> = {};
const NO_GRID: TasteGridWord[] = [];

/**
 * One word, given room. Its meaning first, then how it's used, where it came from and its kin —
 * and at the end, if you want it, a place to keep it.
 */
export function WordPage({ word }: { word: string }) {
  const key = word.toLowerCase();
  // What's kept on this device joins in after hydration, so the server's page and the first paint agree.
  const hydrated = useHydrated();
  const storedWords = useLexicon((s) => s.words);
  const storedGrid = useTasteGridBatch((s) => s.tasteGridBatch);
  const words = hydrated ? storedWords : NO_WORDS;
  const grid = hydrated ? storedGrid : NO_GRID;
  const upsertWord = useLexicon((s) => s.upsertWord);
  const hint = useMemo(() => grid.find((g) => g.word.toLowerCase() === key) ?? null, [grid, key]);

  const [story, setStory] = useState<Partial<DeepDiveResult>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const ac = new AbortController();
    setStory({});
    setError(null);
    setLoading(true);
    fetchWordStory(word, {
      sense: hint?.definition ?? senseFor(word),
      signal: ac.signal,
      onUpdate: (partial) => !ac.signal.aborted && setStory(partial),
    })
      .then((s) => !ac.signal.aborted && setStory(s))
      .catch((e: unknown) => {
        if (!ac.signal.aborted) setError(e instanceof Error ? e.message : "Could not open that word.");
      })
      .finally(() => !ac.signal.aborted && setLoading(false));
    return () => ac.abort();
    // The sense only matters for the first fetch of a word.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [word, attempt]);

  const headword = story.word || words[key]?.word || hint?.word || word;
  const saved: LexiconWord | undefined = words[headword.toLowerCase()] ?? words[key];

  // A word kept before its whole story arrived gets the rest once it lands.
  useEffect(() => {
    if (!saved || !isCompleteStory(story)) return;
    if (saved.reference_definition && saved.origin && saved.example) return;
    upsertWord(
      buildLexiconEntry({ word: saved.word, story, hint, existing: saved, rating: saved.rating, source: saved.source, today: todayISODate() })
    );
  }, [story, saved, hint, upsertWord]);

  const meaning = story.lexy_definition || saved?.lexy_definition || saved?.definition || hint?.definition;
  const reference = story.reference_definition || saved?.reference_definition;
  const referenceSource = story.reference_source || saved?.reference_source;
  const pronunciation = story.pronunciation || saved?.pronunciation || hint?.pronunciation;
  const partOfSpeech = story.part_of_speech || saved?.part_of_speech || hint?.part_of_speech;
  const examples = story.example_sentences ?? (saved?.example ? [saved.example] : []);
  const phrases = story.conversation_phrases ?? [];
  const origin = story.origin || saved?.origin;
  const forms = (story.related_form_definitions ?? []).filter(
    (f) => f?.word?.trim() && f.definition?.trim() && f.word.toLowerCase() !== headword.toLowerCase()
  );
  const related = story.related_words ?? [];
  const waitingForMeaning = loading && !story.reference_definition;
  const waitingForUsage = loading && !story.example_sentences;
  const nothingToShow = !meaning && !loading;

  return (
    <article className="mx-auto max-w-xl lexy-fade">
      <header>
        <div className="flex items-start justify-between gap-4">
          <h1 className="break-words font-serif text-[2.75rem] leading-[1.05] tracking-tight text-ink sm:text-[3.25rem]">{headword}</h1>
          <PronounceButton word={headword} className="mt-2" />
        </div>
        <p className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          {pronunciation ? <IPA className="text-[17px]">{pronunciation}</IPA> : loading && <span className="lexy-wait inline-block h-3 w-24" />}
          {partOfSpeech && <span className="text-[15px] text-muted">{partOfSpeech}</span>}
        </p>
        {story.word && story.word.toLowerCase() !== key && (
          <p className="mt-2 text-sm text-muted">You searched for “{word}”.</p>
        )}
      </header>

      <section className="mt-10">
        {meaning ? (
          <p className="font-serif text-[1.45rem] leading-snug text-ink">{meaning}</p>
        ) : (
          loading && <Waiting lines={2} />
        )}
        {reference ? (
          <p className="mt-4 text-[15px] leading-relaxed text-ink-soft">
            {reference}
            {referenceSource && <span className="text-muted"> — {referenceSource}</span>}
          </p>
        ) : (
          waitingForMeaning && meaning && <Waiting lines={1} className="mt-5" />
        )}
        {error && !story.reference_definition && (
          <div className="mt-6 space-y-2">
            <LexyErrorNote message={error} />
            {!isSignInNeeded(error) && (
              <button type="button" className={textBtn} onClick={() => setAttempt((n) => n + 1)}>
                Try again
              </button>
            )}
          </div>
        )}
      </section>

      {story.nuance && (
        <Section label="What sets it apart">
          <p className="text-[16px] leading-relaxed text-ink-soft">{story.nuance}</p>
        </Section>
      )}

      {(examples.length > 0 || waitingForUsage) && !nothingToShow && (
        <Section label="In a sentence">
          {examples.length > 0 ? (
            <ul className="space-y-3">
              {examples.map((ex, i) => (
                <li key={i} className="font-serif text-[17px] italic leading-relaxed text-ink-soft">
                  {ex}
                </li>
              ))}
            </ul>
          ) : (
            <Waiting lines={3} />
          )}
        </Section>
      )}

      {phrases.length > 0 && (
        <Section label="Out loud">
          <ul className="space-y-2.5">
            {phrases.map((p, i) => (
              <li key={i} className="text-[16px] leading-relaxed text-ink-soft">
                “{p}”
              </li>
            ))}
          </ul>
        </Section>
      )}

      {origin && (
        <Section label="Origin">
          <p className="text-[16px] leading-relaxed text-ink-soft">{origin}</p>
        </Section>
      )}

      {forms.length > 0 && (
        <Section label="Other forms">
          <ul className="space-y-2">
            {forms.map((f) => (
              <li key={`${f.word}-${f.part_of_speech}`} className="text-[15px] leading-relaxed text-ink-soft">
                <Link href={wordHref(f.word)} className="font-serif text-[17px] text-ink hover:text-accent">
                  {f.word}
                </Link>{" "}
                <span className="text-muted">{f.part_of_speech}</span> — {f.definition}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {related.length > 0 && (
        <Section label="Kindred words">
          <p className="flex flex-wrap gap-x-5 gap-y-2">
            {related.map((rw) => (
              <Link key={rw} href={wordHref(rw)} className="font-serif text-[18px] italic text-ink underline-offset-4 hover:underline">
                {rw}
              </Link>
            ))}
          </p>
        </Section>
      )}

      {story.used_by && (
        <Section label="Where you may have met it">
          <p className="text-[15px] leading-relaxed text-ink-soft">{story.used_by}</p>
        </Section>
      )}

      {(meaning || saved) && (
        <Keep word={headword} story={story} saved={saved} fromDiscover={Boolean(hint)} />
      )}
    </article>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <Label className="mb-3">{label}</Label>
      {children}
    </section>
  );
}

/** Rate it to keep it; add a sentence of your own if you like. From Discover, the next word waits. */
function Keep({
  word,
  story,
  saved,
  fromDiscover,
}: {
  word: string;
  story: Partial<DeepDiveResult>;
  saved: LexiconWord | undefined;
  fromDiscover: boolean;
}) {
  const key = word.toLowerCase();
  const upsertWord = useLexicon((s) => s.upsertWord);
  const removeWord = useLexicon((s) => s.removeWord);
  const words = useLexicon((s) => s.words);
  const grid = useTasteGridBatch((s) => s.tasteGridBatch);
  const hint = grid.find((g) => g.word.toLowerCase() === key) ?? null;
  const [sentence, setSentence] = useState(saved?.user_sentence ?? "");
  const lastKey = useRef(key);

  useEffect(() => {
    if (lastKey.current === key) return;
    lastKey.current = key;
    setSentence(useLexicon.getState().words[key]?.user_sentence ?? "");
  }, [key]);

  function rate(v: number) {
    const existing = useLexicon.getState().words[key];
    upsertWord(
      buildLexiconEntry({
        word: existing?.word ?? word,
        story,
        hint,
        existing,
        rating: v,
        sentence,
        source: sourceFor(key) ?? (fromDiscover ? "deep_dive" : "search"),
        today: todayISODate(),
      })
    );
  }

  function saveSentence() {
    const existing = useLexicon.getState().words[key];
    if (!existing) return;
    const s = sentence.trim();
    if (s === (existing.user_sentence ?? "")) return;
    const next: LexiconWord = { ...existing, user_sentence: s };
    if (!s) delete next.user_sentence;
    upsertWord(next);
  }

  const next =
    fromDiscover && saved
      ? (() => {
          const at = grid.findIndex((g) => g.word.toLowerCase() === key);
          for (let step = 1; step < grid.length; step++) {
            const g = grid[(at + step) % grid.length];
            if (!words[g.word.toLowerCase()]) return g;
          }
          return null;
        })()
      : null;

  return (
    <section className="mt-14 border-t border-line pt-10" data-no-lookup>
      <h2 className="font-serif text-xl text-ink">{saved ? (saved.rating >= NOT_FOR_ME_BELOW ? "In your words" : "Set aside") : "Keep this word?"}</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted">
        {saved
          ? saved.rating >= NOT_FOR_ME_BELOW
            ? "It comes back in Practice, and your rating tunes what Discover finds for you."
            : "Rated below 5 — kept out of your list, but it still teaches Lexy your taste."
          : "Rate it to keep it. Below 5 means not for you."}
      </p>
      <div className="mt-6 space-y-6">
        <RateBar key={key} value={saved ? saved.rating : null} onCommit={rate} label={`Your rating for “${word}”`} captureTyping />
        <SentenceCapture word={word} value={sentence} onChange={setSentence} onBlur={saveSentence} id="word-sentence" />
      </div>
      {saved && (
        <button type="button" onClick={() => removeWord(saved.word)} className={`mt-4 ${textBtn}`}>
          Remove from your words
        </button>
      )}
      {next && (
        <Link href={wordHref(next.word)} className="mt-10 flex items-baseline justify-between gap-4 rounded-2xl border border-line px-5 py-4 hover:border-muted">
          <span className="text-sm text-muted">Next in Discover</span>
          <span className="font-serif text-xl text-ink">{next.word} →</span>
        </Link>
      )}
    </section>
  );
}
