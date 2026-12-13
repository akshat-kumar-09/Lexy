"use client";

import { useTasteProfile } from "@/lib/store";
import { useHydrated } from "@/lib/useHydrated";
import Link from "next/link";

/** Words or metaphors, and what Discover is tuned to — one quiet line under the title. */
export function DiscoverNav({ current }: { current: "words" | "metaphors" }) {
  const hydrated = useHydrated();
  const threads = useTasteProfile((s) => s.threads);
  const tab = (id: "words" | "metaphors", href: string, label: string) => (
    <Link
      href={href}
      aria-current={current === id ? "page" : undefined}
      className={`text-sm underline-offset-[6px] ${current === id ? "text-ink underline decoration-1" : "text-muted hover:text-ink"}`}
    >
      {label}
    </Link>
  );
  return (
    <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
      <nav className="flex gap-5" aria-label="Discover">
        {tab("words", "/discover", "Words")}
        {tab("metaphors", "/discover/metaphors", "Metaphors")}
      </nav>
      {hydrated && (
        <p className="min-w-0 text-[13px] text-muted">
          {threads.length ? (
            <>
              Drawn to {threads.slice(0, 3).join(", ")}
              {threads.length > 3 ? "…" : ""} ·{" "}
            </>
          ) : null}
          <Link href="/settings#interests" className="underline underline-offset-4 hover:text-ink">
            {threads.length ? "Change" : "Tell Lexy what you're drawn to"}
          </Link>
        </p>
      )}
    </div>
  );
}
