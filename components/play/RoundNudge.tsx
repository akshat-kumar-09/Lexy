"use client";

import { useSpeech } from "@/lib/speech/store";
import { todayISODate } from "@/lib/store";
import { useHydrated } from "@/lib/useHydrated";
import Link from "next/link";

/** One quiet line on the home page while today's round is still to play. */
export function RoundNudge({ className = "" }: { className?: string }) {
  const hydrated = useHydrated();
  const daily = useSpeech((s) => s.daily);
  if (!hydrated) return null;
  const today = todayISODate();
  if (daily?.date === today && daily.done) return null;
  const started = daily?.date === today && Object.keys(daily.results).length > 0;
  return (
    <Link href="/play/round" className={`group inline-flex min-h-9 items-center gap-2 text-[14px] text-muted hover:text-ink ${className}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden />
      {started ? "Finish today’s round" : "Today’s round is ready"}
      <span className="transition-transform group-hover:translate-x-0.5" aria-hidden>
        →
      </span>
    </Link>
  );
}
