"use client";

import { PageTitle } from "@/components/ui";
import { NOT_FOR_ME_BELOW } from "@/lib/lexyCopy";
import { useRecall } from "@/lib/recallStore";
import { todayISODate, useLexicon } from "@/lib/store";
import { useHydrated } from "@/lib/useHydrated";
import Link from "next/link";

const PRACTICES = [
  { href: "/practice/recall", name: "Recall", line: "A few of your words come back, to be used in a sentence of your own." },
  { href: "/practice/sharpen", name: "Sharpen a line", line: "Your best attempt at a line, said exactly — in your own voice." },
  { href: "/practice/phrase", name: "Turn a phrase", line: "Swap a worn phrase for a fresher one, from subtle to Shakespearean." },
  { href: "/practice/write", name: "Morning page", line: "Write freely and find the words that fit what you meant." },
];

/** The four ways to work with words, each one line. Recall says when words are waiting. */
export function PracticeIndex() {
  const hydrated = useHydrated();
  const lexicon = useLexicon((s) => s.words);
  const session = useRecall((s) => s.session);
  const today = todayISODate();

  let recallNote = "";
  if (hydrated) {
    const ready = Object.values(lexicon).filter((w) => w.rating >= NOT_FOR_ME_BELOW && (w.added ?? "").slice(0, 10) < today).length;
    if (session?.date === today && session.done) recallNote = "Done for today";
    else if (ready) recallNote = "Words waiting";
  }

  return (
    <div className="mx-auto max-w-xl">
      <PageTitle>Practice</PageTitle>
      <ul className="divide-y divide-line border-y border-line">
        {PRACTICES.map((p) => (
          <li key={p.href}>
            <Link href={p.href} className="group block py-5">
              <span className="flex items-baseline justify-between gap-4">
                <span className="font-serif text-[1.45rem] text-ink group-hover:text-accent">{p.name}</span>
                {p.href === "/practice/recall" && recallNote && <span className="shrink-0 text-[13px] text-muted">{recallNote}</span>}
              </span>
              <span className="mt-1 block text-[15px] leading-relaxed text-muted">{p.line}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
