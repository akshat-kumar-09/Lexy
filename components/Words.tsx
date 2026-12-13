"use client";

import { RateBar } from "@/components/RateBar";
import { PageTitle, Waiting, field, textBtn } from "@/components/ui";
import { NOT_FOR_ME_BELOW } from "@/lib/lexyCopy";
import { wordHref } from "@/lib/search";
import { useLexicon } from "@/lib/store";
import type { LexiconWord } from "@/lib/types";
import { useHydrated } from "@/lib/useHydrated";
import Link from "next/link";
import { useMemo, useState } from "react";

type Order = "recent" | "loved" | "az";

const ORDERS: { id: Order; label: string }[] = [
  { id: "recent", label: "Recent" },
  { id: "loved", label: "Loved" },
  { id: "az", label: "A–Z" },
];

function sortWords(list: LexiconWord[], order: Order): LexiconWord[] {
  const out = [...list];
  if (order === "az") out.sort((a, b) => a.word.localeCompare(b.word));
  else if (order === "loved") out.sort((a, b) => b.rating - a.rating || a.word.localeCompare(b.word));
  else out.sort((a, b) => (b.added ?? "").localeCompare(a.added ?? "") || b.rating - a.rating);
  return out;
}

function matches(w: LexiconWord, q: string): boolean {
  if (!q) return true;
  const hay = `${w.word} ${w.lexy_definition ?? ""} ${w.definition} ${w.user_sentence ?? ""}`.toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((t) => hay.includes(t));
}

/** Your lexicon: every word you kept, quietly listed. Each opens its own page. */
export function Words() {
  const hydrated = useHydrated();
  const words = useLexicon((s) => s.words);
  const [q, setQ] = useState("");
  const [order, setOrder] = useState<Order>("recent");

  const all = useMemo(() => Object.values(words), [words]);
  const kept = useMemo(() => sortWords(all.filter((w) => w.rating >= NOT_FOR_ME_BELOW && matches(w, q.trim())), order), [all, q, order]);
  const aside = useMemo(() => sortWords(all.filter((w) => w.rating < NOT_FOR_ME_BELOW && matches(w, q.trim())), "az"), [all, q]);
  const keptTotal = all.filter((w) => w.rating >= NOT_FOR_ME_BELOW).length;

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-xl">
        <PageTitle>Your words</PageTitle>
        <Waiting />
      </div>
    );
  }

  if (!all.length) {
    return (
      <div className="mx-auto max-w-xl">
        <PageTitle>Your words</PageTitle>
        <p className="font-serif text-[1.2rem] leading-relaxed text-ink-soft">
          No words yet. Look one up, or describe what you mean and find its word — then rate it on its page to keep it here.
        </p>
        <div className="mt-6 flex gap-5">
          <Link href="/" className={textBtn}>
            Search
          </Link>
          <Link href="/discover" className={textBtn}>
            Discover words
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl">
      <PageTitle lede={keptTotal === 1 ? "One word kept." : `${keptTotal} words kept.`}>Your words</PageTitle>

      {all.length > 6 && (
        <div className="mb-6 space-y-3">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Find in your words"
            aria-label="Find in your words"
            className={field}
          />
          <div className="flex gap-4" role="group" aria-label="Order">
            {ORDERS.map((o) => (
              <button
                key={o.id}
                type="button"
                aria-pressed={order === o.id}
                onClick={() => setOrder(o.id)}
                className={`min-h-9 text-sm underline-offset-[6px] ${order === o.id ? "text-ink underline decoration-1" : "text-muted hover:text-ink"}`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {kept.length ? (
        <ul className="divide-y divide-line border-y border-line">
          {kept.map((w) => (
            <Row key={w.word} w={w} />
          ))}
        </ul>
      ) : (
        <p className="py-6 text-[15px] text-muted">{q.trim() ? "None of your words match that." : "Nothing kept yet — only words set aside."}</p>
      )}

      {aside.length > 0 && (
        <details className="mt-12">
          <summary className="cursor-pointer text-sm text-muted hover:text-ink">
            Set aside · {aside.length}
          </summary>
          <p className="mt-2 text-[13px] leading-relaxed text-muted">Rated below 5. They stay out of Practice but still teach Lexy your taste.</p>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {aside.map((w) => (
              <Row key={w.word} w={w} />
            ))}
          </ul>
        </details>
      )}

      <p className="mt-16 text-[13px] leading-relaxed text-muted">
        Kept on this device. Sign in to have them everywhere, or take a copy from{" "}
        <Link href="/settings" className="underline underline-offset-4 hover:text-ink">
          Settings
        </Link>
        .
      </p>
    </div>
  );
}

function Row({ w }: { w: LexiconWord }) {
  const meaning = w.lexy_definition || w.definition;
  // A kept metaphor is an image, not a word with a story: it opens in place.
  if (w.source === "metaphor") return <ImageRow w={w} />;
  return (
    <li>
      <Link href={wordHref(w.word)} className="group flex items-baseline gap-4 py-3.5">
        <span className="min-w-0 flex-1">
          <span className="font-serif text-[1.25rem] text-ink group-hover:text-accent">{w.word}</span>
          {meaning && <span className="mt-0.5 block truncate text-sm text-muted">{meaning}</span>}
        </span>
        <span className="shrink-0 text-[13px] tabular-nums text-muted">{w.rating.toFixed(1)}</span>
      </Link>
    </li>
  );
}

function ImageRow({ w }: { w: LexiconWord }) {
  const updateRating = useLexicon((s) => s.updateRating);
  const removeWord = useLexicon((s) => s.removeWord);
  return (
    <li>
      <details className="group">
        <summary className="flex cursor-pointer items-baseline gap-4 py-3.5">
          <span className="min-w-0 flex-1">
            <span className="font-serif text-[1.25rem] italic text-ink group-hover:text-accent">{w.word}</span>
            <span className="mt-0.5 block truncate text-sm text-muted">metaphor</span>
          </span>
          <span className="shrink-0 text-[13px] tabular-nums text-muted">{w.rating.toFixed(1)}</span>
        </summary>
        <div className="space-y-4 pb-6">
          <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink-soft">{w.definition}</p>
          {w.example && <p className="font-serif text-[1.05rem] italic leading-relaxed text-ink-soft">“{w.example}”</p>}
          {w.user_sentence && <p className="text-[15px] leading-relaxed text-ink">Yours: “{w.user_sentence}”</p>}
          <RateBar value={w.rating} onCommit={(v) => updateRating(w.word, v)} label={`Your rating for “${w.word}”`} />
          <button type="button" onClick={() => removeWord(w.word)} className={textBtn}>
            Remove from your words
          </button>
        </div>
      </details>
    </li>
  );
}
