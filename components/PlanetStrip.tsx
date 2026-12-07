"use client";

import { localISODate, orbIdForLocation, type OrbId } from "@/lib/orbs";
import { WEEKDAYS, planetById, planetOfOrb } from "@/lib/planets";
import { useToday } from "@/lib/todayStore";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { useEffect, useState } from "react";

/**
 * Under the header on every planet's page: which planet you've landed on and what it's the best
 * at. Tap for its truth and how it coaches. The Moon has two halves: pour it out, and name it.
 */
export function PlanetStrip({ orbId }: { orbId: OrbId }) {
  const planet = planetOfOrb(orbId);
  const [open, setOpen] = useState(false);
  if (!planet) return null;
  return (
    <div className="border-b border-[#EDE8E0] bg-[#FBF8F2]/80 px-4 sm:px-5 md:px-10" data-no-deep-dive>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex min-h-11 w-full items-center gap-2 text-left"
      >
        <span aria-hidden className="w-5 text-center font-serif text-[17px] text-[#5E4626]">
          {planet.glyph}
        </span>
        <span className="shrink-0 font-serif text-[15px] text-[#1C1917]">{planet.name}</span>
        <span className="min-w-0 truncate font-serif text-[13px] italic text-[#8B7355]">
          {planet.title} · {planet.power}
        </span>
        <span className="ml-auto shrink-0 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#B0A898]">
          {open ? "Less" : "Its truth"}
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="max-w-2xl space-y-1.5 pb-3 pl-7 text-[13px] leading-snug text-[#4A4340]">
              <p>{planet.goat}</p>
              <p className="font-serif italic text-[#6A6360]">{planet.truth}</p>
              <p className="text-[12px] text-[#8B7355]">
                How it coaches: {planet.voice}
                {planet.day != null ? ` It rules ${WEEKDAYS[planet.day]}.` : ""}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {planet.id === "moon" && (
        <nav aria-label="The Moon's two halves" className="-mt-0.5 flex gap-1.5 pb-2.5 pl-7">
          {[
            { id: "scribble" as const, href: "/scribble", label: "Pour it out" },
            { id: "articulate" as const, href: "/articulate", label: "Name a feeling" },
          ].map((t) => (
            <Link
              key={t.id}
              href={t.href}
              aria-current={orbId === t.id ? "page" : undefined}
              className={`flex min-h-9 items-center rounded-full px-3.5 text-[12.5px] font-semibold ${
                orbId === t.id ? "bg-[#1C1917] text-[#F5EFE0]" : "border border-[#E2D9CB] bg-white text-[#6A6360]"
              }`}
            >
              {t.label}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}

/** While today's session is open, the day's planet (and Your voice) show a way back to it. */
export function BackToToday({ pathname }: { pathname: string }) {
  const days = useToday((s) => s.days);
  const [date, setDate] = useState<string | null>(null);
  useEffect(() => setDate(localISODate(Date.now())), [pathname]);
  if (!date) return null;
  const day = days.find((d) => d.date === date);
  const orb = orbIdForLocation(pathname);
  if (!day || day.finishedAt || !orb) return null;
  const p = planetById(day.planet);
  if (!p.orbs.includes(orb) && orb !== "voice") return null;
  return (
    <Link
      href="/today"
      className="fixed bottom-[max(1rem,calc(0.75rem+env(safe-area-inset-bottom)))] left-3 z-[35] flex min-h-11 items-center gap-2 rounded-full border border-[#A8875C]/45 bg-[#FFFDF8]/95 px-4 text-[13px] font-semibold text-[#5E4626] shadow-[0_4px_20px_rgba(28,25,23,0.12)] backdrop-blur-sm active:scale-[0.98] md:bottom-6 md:left-6"
    >
      <span aria-hidden>←</span> Back to Today
    </Link>
  );
}
