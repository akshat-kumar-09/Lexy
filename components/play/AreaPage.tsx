"use client";

import { LexyErrorNote } from "@/components/LexyErrorNote";
import { Label, PageTitle, Waiting, btn, btnQuiet, textBtn } from "@/components/ui";
import { writeFreshRound } from "@/lib/claude";
import { areaOf } from "@/lib/speech/areas";
import { BANK, bankFor } from "@/lib/speech/bank";
import { STATUS_LABEL, areaProgress } from "@/lib/speech/engine";
import { useSpeech } from "@/lib/speech/store";
import type { AreaId, SpeechItem } from "@/lib/speech/types";
import { todayISODate } from "@/lib/store";
import { useHydrated } from "@/lib/useHydrated";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** Lexy may write fresh games once most of the hand-written ones are learned. */
const FRESH_FROM = 0.6;

function gist(i: SpeechItem): string {
  switch (i.kind) {
    case "choose":
      return i.prompt || i.context || "";
    case "elevate":
      return i.plain;
    case "mend":
      return i.sentence;
    case "order":
      return i.words.join(", ");
  }
}

/** One area: the idea to study, where you are with it, and a round of its games. */
export function AreaPage({ id }: { id: AreaId }) {
  const area = areaOf(id)!;
  const hydrated = useHydrated();
  const router = useRouter();
  const stats = useSpeech((s) => s.stats);
  const free = useSpeech((s) => s.free);
  const written = useSpeech((s) => s.extra[id]);
  const addExtra = useSpeech((s) => s.addExtra);
  const [writing, setWriting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const today = todayISODate();

  const p = areaProgress(id, BANK, stats, today);
  const inProgress = free?.area === id && free.date === today && !free.done;
  const freshLeft = (written ?? []).filter((i) => !stats[i.id]).length;
  const canWrite = p.total > 0 && p.learned / p.total >= FRESH_FROM;

  async function writeRound() {
    if (writing) return;
    setWriting(true);
    setError(null);
    try {
      const avoid = [...bankFor(id), ...(written ?? [])].map(gist).filter(Boolean);
      const items = await writeFreshRound(id, avoid);
      addExtra(id, items);
      useSpeech.setState({ free: null });
      router.push(`/play/round?area=${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lexy couldn't write a round just now.");
      setWriting(false);
    }
  }

  let status = "";
  if (hydrated) {
    status = p.status === "new" ? `${p.total} games, none played yet.` : `${STATUS_LABEL[p.status]}: ${p.learned} of ${p.total} learned`;
    if (p.status !== "new" && p.due) status += `, ${p.due} back for review today.`;
    else if (p.status !== "new") status += ".";
  }

  return (
    <div className="mx-auto max-w-xl">
      <Link href="/play" className={`${textBtn} -mt-2 mb-6`}>
        ← Play
      </Link>
      <PageTitle lede={area.line}>{area.name}</PageTitle>

      <section>
        <Label as="h2">The idea</Label>
        <ol className="mt-4 space-y-6">
          {area.primer.map((pr, i) => (
            <li key={pr.idea} className="flex gap-4">
              <span className="w-4 shrink-0 pt-0.5 text-[13px] tabular-nums text-muted">{i + 1}</span>
              <span>
                <span className="block text-[16px] leading-relaxed text-ink">{pr.idea}</span>
                <span className="mt-1 block font-serif text-[16px] italic leading-relaxed text-ink-soft">{pr.example}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-12 border-t border-line pt-8">
        {hydrated ? <p className="text-[15px] leading-relaxed text-muted">{status}</p> : <Waiting lines={1} className="max-w-xs" />}
        <Link href={`/play/round?area=${id}`} className={`${btn} mt-5`}>
          {inProgress ? "Continue your round" : "Play a round"}
        </Link>
      </section>

      {hydrated && (canWrite || freshLeft > 0) && (
        <section className="mt-12">
          <Label as="h2">Fresh games</Label>
          <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-muted">
            {freshLeft > 0
              ? `Lexy has written ${freshLeft} new ${freshLeft === 1 ? "game" : "games"} here for you. They come up in your rounds.`
              : "You’ve learned most of these games. Lexy can write you a fresh round, new situations on the same idea."}
          </p>
          {writing ? (
            <Waiting lines={2} className="mt-5 max-w-sm" />
          ) : (
            <button type="button" onClick={writeRound} className={`${btnQuiet} mt-5`}>
              Write a fresh round
            </button>
          )}
          {error && <LexyErrorNote message={error} className="mt-5" />}
        </section>
      )}
    </div>
  );
}
