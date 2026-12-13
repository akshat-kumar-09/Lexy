"use client";

import { LexyErrorNote } from "@/components/LexyErrorNote";
import { WordsWorthKeeping } from "@/components/WordsWorthKeeping";
import { IPA, Label, PageTitle, Waiting, btn, btnQuiet, writingField } from "@/components/ui";
import { analyseScribble, readHandwriting } from "@/lib/claude";
import { wordHref } from "@/lib/search";
import { rememberSense } from "@/lib/senseHints";
import { useLexicon } from "@/lib/store";
import type { ScribbleAnalysis } from "@/lib/types";
import Link from "next/link";
import { useRef, useState } from "react";

function fileToBase64(file: File): Promise<{ base64: string; mediaType: string }> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => {
      const m = String(r.result).match(/^data:([^;]+);base64,(.+)$/);
      if (m) resolve({ mediaType: m[1], base64: m[2] });
      else reject(new Error("Could not read that image."));
    };
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `sr-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Morning page: write freely, or bring a page you wrote by hand. Lexy lifts the draft, names the
 * places where one word would change everything, opens your ideas, and finds words that fit you.
 */
export function MorningPage() {
  const appendRewrite = useLexicon((s) => s.appendScribbleRewrite);
  const rewrites = useLexicon((s) => s.scribble_rewrites);

  const [text, setText] = useState("");
  const [reading, setReading] = useState(false);
  const [lifting, setLifting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScribbleAnalysis | null>(null);
  const [written, setWritten] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  async function readPhoto(file: File | null) {
    if (!file) return;
    setReading(true);
    setError(null);
    try {
      const { base64, mediaType } = await fileToBase64(file);
      const read = await readHandwriting(base64, mediaType);
      setText((t) => (t.trim() ? `${t.trimEnd()}\n\n${read}` : read));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read that handwriting.");
    } finally {
      setReading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function lift() {
    const t = text.trim();
    if (!t || lifting) return;
    setLifting(true);
    setError(null);
    try {
      const r = await analyseScribble(t);
      setResult(r);
      setWritten(t);
      appendRewrite({ id: newId(), saved_at: new Date().toISOString(), source_excerpt: t.slice(0, 2000), upgraded_version: r.upgraded_version });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read your page.");
    } finally {
      setLifting(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <PageTitle lede="Write whatever is on your mind, or bring a page you wrote by hand. Lexy lifts the draft and finds the words that fit what you meant.">
        Morning page
      </PageTitle>

      {!result && (
        <div className="space-y-4">
          <textarea
            aria-label="Your page"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={12}
            disabled={lifting || reading}
            placeholder="This morning something is shifting. I said less than I meant…"
            className={`resize-y ${writingField}`}
          />
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <button type="button" disabled={!text.trim() || lifting || reading} onClick={() => void lift()} className={btn}>
              {lifting ? "Reading your page…" : "Lift it"}
            </button>
            <label className={`cursor-pointer text-sm text-muted underline-offset-4 hover:text-ink hover:underline ${reading || lifting ? "pointer-events-none opacity-50" : ""}`}>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/heic"
                className="sr-only"
                onChange={(e) => void readPhoto(e.target.files?.[0] ?? null)}
              />
              {reading ? "Reading your handwriting…" : "Or read a handwritten page"}
            </label>
          </div>
          {lifting && <Waiting lines={4} className="pt-6" />}
        </div>
      )}

      {error && <LexyErrorNote message={error} className="mt-6" />}

      {result && (
        <div className="lexy-fade space-y-14">
          <section>
            <Label className="mb-3">Lifted</Label>
            <p className="whitespace-pre-line font-serif text-[1.2rem] leading-[1.85] text-ink">{result.upgraded_version}</p>
            <details className="mt-5">
              <summary className="cursor-pointer text-[13px] text-muted hover:text-ink">What you wrote</summary>
              <p className="mt-3 whitespace-pre-line font-serif text-[16px] italic leading-relaxed text-muted">{written}</p>
            </details>
          </section>

          {result.word_upgrades.length > 0 && (
            <section>
              <Label className="mb-2">Where one word changes everything</Label>
              <ul className="divide-y divide-line border-y border-line">
                {result.word_upgrades.map((u, i) => (
                  <li key={i} className="py-4">
                    <p className="text-sm text-muted">
                      <span className="line-through decoration-muted/60">{u.original_phrase}</span> →{" "}
                      <Link
                        href={wordHref(u.upgraded_word)}
                        onClick={() => rememberSense(u.upgraded_word, u.why, "scribble")}
                        className="font-serif text-[1.2rem] text-ink hover:text-accent"
                      >
                        {u.upgraded_word}
                      </Link>{" "}
                      {u.pronunciation && <IPA>{u.pronunciation}</IPA>}
                    </p>
                    <p className="mt-1 text-[15px] leading-relaxed text-ink-soft">{u.why}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {result.key_idea_expansions.length > 0 && (
            <section>
              <Label className="mb-2">Your ideas, opened</Label>
              <ul className="space-y-6">
                {result.key_idea_expansions.map((x, i) => (
                  <li key={i}>
                    <p className="font-serif text-[1.15rem] text-ink">{x.idea}</p>
                    <p className="mt-1 text-[15px] leading-relaxed text-ink-soft">{x.expansion}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <WordsWorthKeeping
            title="Words that fit you"
            source="scribble"
            words={result.vocabulary_candidates.map((c) => ({ word: c.word, definition: c.definition, why: c.why_relevant }))}
          />

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                setResult(null);
                setText("");
              }}
              className={btn}
            >
              A new page
            </button>
            <button type="button" onClick={() => setResult(null)} className={btnQuiet}>
              Back to what I wrote
            </button>
          </div>
        </div>
      )}

      {rewrites.length > 0 && !lifting && (
        <section className="mt-20">
          <Label className="mb-2">Earlier pages</Label>
          <ul className="divide-y divide-line border-y border-line">
            {rewrites.slice(0, 12).map((rw) => {
              const d = new Date(rw.saved_at);
              const when = Number.isNaN(d.getTime())
                ? rw.saved_at
                : d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
              return (
                <li key={rw.id}>
                  <details className="group">
                    <summary className="flex cursor-pointer items-baseline gap-4 py-3">
                      <span className="w-24 shrink-0 text-[13px] text-muted">{when}</span>
                      <span className="min-w-0 truncate font-serif text-[15px] italic text-ink-soft">{rw.source_excerpt}</span>
                    </summary>
                    <p className="whitespace-pre-line pb-5 font-serif text-[16px] leading-relaxed text-ink">{rw.upgraded_version}</p>
                  </details>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
