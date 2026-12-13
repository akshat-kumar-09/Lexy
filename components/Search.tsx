"use client";

import { LexyErrorNote } from "@/components/LexyErrorNote";
import { RoundNudge } from "@/components/play/RoundNudge";
import { IPA, Waiting, textBtn } from "@/components/ui";
import { findWords } from "@/lib/claude";
import { NOT_FOR_ME_BELOW } from "@/lib/lexyCopy";
import { cacheReverse, cachedReverse, useRecentSearches } from "@/lib/recentSearches";
import {
  cleanQuery,
  guessMode,
  lookupTarget,
  meaningMatches,
  prefixMatches,
  wordHref,
  type ReverseResult,
  type SearchMode,
} from "@/lib/search";
import { useLexicon } from "@/lib/store";
import { rememberSense } from "@/lib/senseHints";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type Answer =
  | { state: "idle" }
  | { state: "loading"; q: string }
  | { state: "done"; result: ReverseResult }
  | { state: "error"; q: string; message: string };

const MODES: { id: SearchMode; label: string }[] = [
  { id: "word", label: "Word → meaning" },
  { id: "meaning", label: "Meaning → word" },
];

const PLACEHOLDER: Record<SearchMode, string> = {
  word: "A word — reticent, sonder, ad hoc…",
  meaning: "Describe it — someone who keeps their thoughts locked away…",
};

/**
 * Search, both ways. Type a word to open its meaning; describe a meaning to find the words for it.
 * Lexy guesses which you mean as you type, and the switch under the field says which way it will go.
 */
export function Search() {
  const router = useRouter();
  const params = useSearchParams();
  const urlQuery = cleanQuery(params.get("q") ?? "");

  const words = useLexicon((s) => s.words);
  const recent = useRecentSearches((s) => s.recent);
  const remember = useRecentSearches((s) => s.remember);
  const forget = useRecentSearches((s) => s.forget);
  const clearRecent = useRecentSearches((s) => s.clear);

  const [q, setQ] = useState(urlQuery);
  const [chosen, setChosen] = useState<SearchMode | null>(urlQuery ? "meaning" : null);
  const [answer, setAnswer] = useState<Answer>({ state: "idle" });
  const [hint, setHint] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const runId = useRef(0);

  // The box grows with a longer description, so the whole of it stays in view.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [q]);

  const mode: SearchMode = chosen ?? guessMode(q);
  const kept = useMemo(() => Object.values(words).filter((w) => w.rating >= NOT_FOR_ME_BELOW), [words]);

  const run = useCallback(async (query: string) => {
    const id = ++runId.current;
    const hit = cachedReverse(query);
    if (hit) {
      setAnswer({ state: "done", result: hit });
      return;
    }
    setAnswer({ state: "loading", q: query });
    try {
      const result = await findWords(query);
      cacheReverse(result);
      if (runId.current === id) setAnswer({ state: "done", result });
    } catch (e) {
      if (runId.current === id)
        setAnswer({ state: "error", q: query, message: e instanceof Error ? e.message : "Lexy couldn't search just now." });
    }
  }, []);

  // A meaning search lives in the address (?q=…), so back, reload and sharing all work.
  useEffect(() => {
    if (!urlQuery) {
      runId.current += 1;
      setAnswer({ state: "idle" });
      return;
    }
    setQ(urlQuery);
    setChosen("meaning");
    void run(urlQuery);
  }, [urlQuery, run]);

  useEffect(() => {
    if (window.matchMedia("(pointer: fine)").matches && !urlQuery) inputRef.current?.focus();
    // Only on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function submit(raw = q, as: SearchMode = mode) {
    const query = cleanQuery(raw);
    if (!query) return;
    setHint(null);
    if (as === "word") {
      const target = lookupTarget(query);
      if (!target) {
        setHint("That doesn't look like a single word. Search by meaning instead?");
        return;
      }
      remember(target, "word");
      router.push(wordHref(target));
      return;
    }
    remember(query, "meaning");
    if (query === urlQuery) void run(query);
    else router.push(`/?q=${encodeURIComponent(query)}`);
  }

  function clear() {
    setQ("");
    setChosen(null);
    setHint(null);
    if (urlQuery) router.push("/");
    inputRef.current?.focus();
  }

  const typing = cleanQuery(q);
  const showingAnswer = answer.state !== "idle" && typing === urlQuery;
  const suggestions = mode === "word" && typing && !showingAnswer ? prefixMatches(typing, kept) : [];
  const yours = showingAnswer ? meaningMatches(urlQuery, kept) : [];

  return (
    <div className="mx-auto max-w-xl">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className={answer.state === "idle" && !typing ? "pt-[8vh] sm:pt-[12vh]" : ""}
      >
        <label htmlFor="lexy-search" className="block font-serif text-[1.75rem] leading-tight tracking-tight text-ink sm:text-[2rem]">
          {mode === "word" ? "What does it mean?" : "What's the word?"}
        </label>

        <div className="relative mt-5">
          <textarea
            ref={inputRef}
            id="lexy-search"
            rows={1}
            value={q}
            onChange={(e) => {
              setQ(e.target.value.replace(/\n/g, " "));
              setHint(null);
              if (!e.target.value.trim()) setChosen(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder={PLACEHOLDER[mode]}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={mode === "meaning"}
            enterKeyHint="search"
            maxLength={300}
            className="block w-full resize-none overflow-hidden rounded-2xl border border-line bg-raised py-4 pl-5 pr-12 font-serif text-[1.2rem] leading-snug text-ink outline-none transition-colors placeholder:text-muted/70 focus:border-muted"
          />
          {q && (
            <button
              type="button"
              onClick={clear}
              aria-label="Clear"
              className="absolute right-2 top-2.5 flex h-10 w-10 items-center justify-center rounded-full text-muted hover:text-ink"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
              </svg>
            </button>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div role="radiogroup" aria-label="Search by" className="flex gap-1 rounded-full bg-wash p-1">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={mode === m.id}
                onClick={() => {
                  setChosen(m.id);
                  setHint(null);
                  inputRef.current?.focus();
                }}
                className={`min-h-9 rounded-full px-3.5 text-[13px] transition-colors ${
                  mode === m.id ? "bg-raised text-ink shadow-[0_0_0_1px_var(--line)]" : "text-muted hover:text-ink"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          {typing && !showingAnswer && (
            <button type="submit" className="min-h-9 text-[13px] text-muted hover:text-ink">
              Press Enter ↵
            </button>
          )}
        </div>

        {hint && (
          <p className="mt-4 text-sm text-muted">
            {hint}{" "}
            <button type="button" className="text-ink underline underline-offset-4" onClick={() => submit(q, "meaning")}>
              Find words for it
            </button>
          </p>
        )}
      </form>

      {suggestions.length > 0 && (
        <div className="mt-6">
          <p className="text-[13px] text-muted">In your words</p>
          <ul className="mt-1">
            {suggestions.map((w) => (
              <li key={w.word}>
                <Link href={wordHref(w.word)} className="flex items-baseline gap-3 py-2 hover:text-accent">
                  <span className="font-serif text-lg text-ink">{w.word}</span>
                  <span className="truncate text-sm text-muted">{w.lexy_definition || w.definition}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {showingAnswer && (
        <section aria-live="polite" className="mt-10">
          {yours.length > 0 && (
            <p className="mb-6 text-sm text-muted">
              Already yours:{" "}
              {yours.map((w, i) => (
                <span key={w.word}>
                  {i > 0 && ", "}
                  <Link href={wordHref(w.word)} className="font-serif text-base italic text-ink underline-offset-4 hover:underline">
                    {w.word}
                  </Link>
                </span>
              ))}
            </p>
          )}
          {answer.state === "loading" && (
            <div>
              <p className="font-serif text-lg italic text-muted">Finding the words…</p>
              <Waiting lines={4} className="mt-6" />
            </div>
          )}
          {answer.state === "error" && (
            <div className="space-y-3">
              <LexyErrorNote message={answer.message} />
              <button type="button" className={textBtn} onClick={() => void run(answer.q)}>
                Try again
              </button>
            </div>
          )}
          {answer.state === "done" && <Results result={answer.result} />}
        </section>
      )}

      {!typing && answer.state === "idle" && (
        <>
          <RoundNudge className="mt-8" />
          <Resting
            recent={recent}
            onPick={(r) => (r.mode === "word" ? router.push(wordHref(r.q)) : router.push(`/?q=${encodeURIComponent(r.q)}`))}
            onForget={forget}
            onClear={clearRecent}
            onTry={(text, as) => {
              setQ(text);
              setChosen(as);
              submit(text, as);
            }}
          />
        </>
      )}
    </div>
  );
}

function Results({ result }: { result: ReverseResult }) {
  const [first, ...rest] = result.hits;
  const lexicon = useLexicon((s) => s.words);
  const kept = (w: string) => {
    const k = lexicon[w.toLowerCase()];
    return k && k.rating >= NOT_FOR_ME_BELOW ? <span className="text-[13px] text-good">yours</span> : null;
  };
  const open = (h: ReverseResult["hits"][number]) => rememberSense(h.word, h.definition);
  return (
    <div className="lexy-fade">
      {result.note && <p className="mb-8 font-serif text-[17px] italic leading-relaxed text-ink-soft">{result.note}</p>}
      <Link href={wordHref(first.word)} onClick={() => open(first)} className="group block">
        <p className="text-[13px] text-muted">Closest</p>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="font-serif text-[2.4rem] leading-none tracking-tight text-ink group-hover:text-accent">{first.word}</span>
          {first.pronunciation && <IPA className="text-base">{first.pronunciation}</IPA>}
          {first.part_of_speech && <span className="text-sm text-muted">{first.part_of_speech}</span>}
          {kept(first.word)}
        </p>
        <p className="mt-3 font-serif text-[1.2rem] leading-snug text-ink">{first.definition}</p>
        {first.fit && <p className="mt-2 text-[15px] leading-relaxed text-muted">{first.fit}</p>}
      </Link>

      {rest.length > 0 && (
        <>
          <p className="mt-12 text-[13px] text-muted">Other shades</p>
          <ul className="mt-2 divide-y divide-line border-y border-line">
            {rest.map((h) => (
              <li key={h.word}>
                <Link href={wordHref(h.word)} onClick={() => open(h)} className="group block py-4">
                  <p className="flex flex-wrap items-baseline gap-x-3">
                    <span className="font-serif text-[1.45rem] leading-tight text-ink group-hover:text-accent">{h.word}</span>
                    {h.part_of_speech && <span className="text-[13px] text-muted">{h.part_of_speech}</span>}
                    {kept(h.word)}
                  </p>
                  <p className="mt-1 text-[15px] leading-relaxed text-ink-soft">{h.definition}</p>
                  {h.fit && <p className="mt-1 text-sm leading-relaxed text-muted">{h.fit}</p>}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

const EXAMPLES: { text: string; as: SearchMode }[] = [
  { text: "someone who keeps their thoughts locked away", as: "meaning" },
  { text: "ephemeral", as: "word" },
  { text: "the warmth of sun on a cold day", as: "meaning" },
];

function Resting({
  recent,
  onPick,
  onForget,
  onClear,
  onTry,
}: {
  recent: { q: string; mode: SearchMode }[];
  onPick: (r: { q: string; mode: SearchMode }) => void;
  onForget: (q: string) => void;
  onClear: () => void;
  onTry: (text: string, as: SearchMode) => void;
}) {
  if (recent.length === 0) {
    return (
      <div className="mt-12">
        <p className="text-[13px] text-muted">Try</p>
        <ul className="mt-2 space-y-1">
          {EXAMPLES.map((ex) => (
            <li key={ex.text}>
              <button
                type="button"
                onClick={() => onTry(ex.text, ex.as)}
                className="py-1.5 text-left font-serif text-[17px] italic text-ink-soft hover:text-ink"
              >
                {ex.text}
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <div className="mt-12">
      <div className="flex items-baseline justify-between">
        <p className="text-[13px] text-muted">Recent</p>
        <button type="button" onClick={onClear} className="text-[13px] text-muted hover:text-ink">
          Clear
        </button>
      </div>
      <ul className="mt-2">
        {recent.map((r) => (
          <li key={r.q} className="group flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onPick(r)}
              className={`min-w-0 truncate py-2 text-left font-serif text-[17px] text-ink-soft hover:text-ink ${
                r.mode === "meaning" ? "italic" : ""
              }`}
            >
              {r.q}
            </button>
            <button
              type="button"
              onClick={() => onForget(r.q)}
              aria-label={`Remove ${r.q}`}
              className="shrink-0 px-2 text-muted opacity-0 transition-opacity hover:text-ink group-hover:opacity-100 focus:opacity-100"
            >
              ×
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
