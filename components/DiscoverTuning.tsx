"use client";

import { useTasteProfile } from "@/lib/store";
import { useHydrated } from "@/lib/useHydrated";
import Link from "next/link";

/** What Discover is tuned to, and where to change it: one quiet line under the title. */
export function DiscoverTuning() {
  const hydrated = useHydrated();
  const threads = useTasteProfile((s) => s.threads);
  if (!hydrated) return <div className="mb-6 min-h-5" />;
  return (
    <p className="mb-6 text-[13px] text-muted">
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
  );
}
