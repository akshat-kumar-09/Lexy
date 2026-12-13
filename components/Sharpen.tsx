"use client";

import { LexyErrorNote } from "@/components/LexyErrorNote";
import { Label, PageTitle, btn, btnQuiet, field, textBtn, writingField } from "@/components/ui";
import { WordsWorthKeeping } from "@/components/WordsWorthKeeping";
import { sharpenLine, type SharpenInput } from "@/lib/claude";
import { splitByPhrases } from "@/lib/textMarks";
import type { SharpenResult, SharpenVersion } from "@/lib/types";
import { useState } from "react";

const TONES = ["Direct", "Diplomatic", "Warm", "Formal", "Playful", "Persuasive", "Poetic"];

/**
 * Sharpen: your best attempt at a line, back in exact words — three registers, the vague parts
 * named, and the words worth keeping.
 */
export function Sharpen() {
  const [line, setLine] = useState("");
  const [intent, setIntent] = useState("");
  const [tone, setTone] = useState("");
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SharpenResult | null>(null);
  const [asked, setAsked] = useState<SharpenInput | null>(null);

  async function run(input: SharpenInput) {
    if (!input.line.trim() || loading) return;
    setLoading(true);
    setError(null);
    try {
      setResult(await sharpenLine(input));
      setAsked(input);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not sharpen that line");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <PageTitle lede="Paste the line you know could be said better. Lexy keeps your voice and finds the exact words.">
        Sharpen a line
      </PageTitle>

      {!result && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run({ line, intent, tone });
          }}
          className="space-y-5"
        >
          <textarea
            aria-label="Your line"
            value={line}
            onChange={(e) => setLine(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void run({ line, intent, tone });
            }}
            rows={3}
            disabled={loading}
            placeholder="The new design is actually not the best looking."
            className={`resize-none ${writingField}`}
          />

          {more ? (
            <div className="space-y-5">
              <div>
                <label htmlFor="sharpen-intent" className="text-[13px] font-medium text-muted">
                  What you really mean
                </label>
                <textarea
                  id="sharpen-intent"
                  value={intent}
                  onChange={(e) => setIntent(e.target.value)}
                  rows={2}
                  disabled={loading}
                  placeholder="It looks cheap. I want it to feel premium."
                  className={`mt-2 resize-none ${field}`}
                />
              </div>
              <div>
                <label htmlFor="sharpen-tone" className="text-[13px] font-medium text-muted">
                  Tone
                </label>
                <input
                  id="sharpen-tone"
                  list="sharpen-tones"
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                  disabled={loading}
                  placeholder="Your own — or direct, warm, firm but kind…"
                  className={`mt-2 ${field}`}
                />
                <datalist id="sharpen-tones">
                  {TONES.map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
              </div>
            </div>
          ) : (
            <button type="button" className={textBtn} onClick={() => setMore(true)}>
              Add what you mean, or a tone
            </button>
          )}

          <button type="submit" disabled={loading || !line.trim()} className={btn}>
            {loading ? "Finding the exact words…" : "Sharpen"}
          </button>
        </form>
      )}

      {error && <LexyErrorNote message={error} className="mt-6" />}

      {result && asked && (
        <div className="lexy-fade space-y-12">
          <Diagnosis line={asked.line} result={result} />

          <section>
            <Label className="mb-4">Said exactly{asked.tone ? ` — ${asked.tone.toLowerCase()}` : ""}</Label>
            <div className="divide-y divide-line border-y border-line">
              {result.versions.map((v, i) => (
                <Version key={`${v.tone}-${i}`} version={v} best={i === 0} />
              ))}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="text-[13px] text-muted">Another tone:</span>
              {TONES.filter((t) => t !== asked.tone)
                .slice(0, 4)
                .map((t) => (
                  <button
                    key={t}
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setTone(t);
                      void run({ ...asked, tone: t });
                    }}
                    className={textBtn}
                  >
                    {t}
                  </button>
                ))}
              {loading && <span className="text-[13px] italic text-muted">Re-sharpening…</span>}
            </div>
          </section>

          {result.words.length > 0 && <WordsWorthKeeping words={result.words} source="sharpen" />}

          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => setResult(null)} className={btnQuiet}>
              Edit the line
            </button>
            <button
              type="button"
              onClick={() => {
                setResult(null);
                setLine("");
                setIntent("");
              }}
              className={btn}
            >
              A new line
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Their line with the vague parts marked, and what Lexy took them to mean. */
function Diagnosis({ line, result }: { line: string; result: SharpenResult }) {
  const segments = splitByPhrases(
    line,
    result.vague.map((v) => v.phrase)
  );
  return (
    <section>
      <Label className="mb-3">Your line</Label>
      <p className="font-serif text-[1.3rem] leading-relaxed text-ink-soft">
        {segments.map((s, i) =>
          s.mark == null ? (
            <span key={i}>{s.text}</span>
          ) : (
            <span key={i} title={result.vague[s.mark]?.why} className="underline decoration-bad/50 decoration-wavy decoration-1 underline-offset-[6px]">
              {s.text}
            </span>
          )
        )}
      </p>
      {result.vague.length > 0 && (
        <ul className="mt-4 space-y-1.5">
          {result.vague.map((v) => (
            <li key={v.phrase} className="text-[15px] leading-snug text-muted">
              <span className="text-ink">“{v.phrase}”</span> — {v.why}
            </li>
          ))}
        </ul>
      )}
      {result.intent && <p className="mt-4 font-serif text-[17px] italic leading-relaxed text-ink-soft">You mean: {result.intent}</p>}
    </section>
  );
}

function Version({ version, best }: { version: SharpenVersion; best: boolean }) {
  const [copied, setCopied] = useState(false);
  const segments = splitByPhrases(
    version.text,
    version.swaps.map((s) => s.to)
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(version.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* select-and-copy still works */
    }
  }

  return (
    <article className="py-5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[13px] text-muted">
          {version.tone}
          {best && " · best fit"}
        </p>
        <button type="button" onClick={() => void copy()} className="text-[13px] text-muted hover:text-ink">
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <p className={`mt-2 font-serif leading-relaxed text-ink ${best ? "text-[1.35rem]" : "text-[1.15rem]"}`}>
        {segments.map((s, i) =>
          s.mark == null ? (
            <span key={i}>{s.text}</span>
          ) : (
            <span key={i} className="bg-accent/15 px-0.5">
              {s.text}
            </span>
          )
        )}
      </p>
      {version.swaps.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {version.swaps.map((s, i) => (
            <li key={i} className="text-sm leading-snug text-muted">
              <span className="line-through decoration-muted/60">{s.from}</span> → <span className="text-ink">{s.to}</span>
              {s.why && <span> — {s.why}</span>}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
