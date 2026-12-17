"use client";

import { Interests } from "@/components/Interests";
import { PageTitle, btn, btnQuiet, textBtn } from "@/components/ui";
import { lexyFetch } from "@/lib/authFetch";
import { mergeLexiconPreferLocal } from "@/lib/lexiconMigrate";
import { importLexiconFromUnknown, useLexicon } from "@/lib/store";
import type { LexiconData } from "@/lib/types";
import { SignedIn, SignedOut, UserButton, useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const clerkConfigured = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

function feedbackHref(): string {
  const configured = process.env.NEXT_PUBLIC_FEEDBACK_URL?.trim();
  if (configured) {
    try {
      return new URL(configured).toString();
    } catch {
      /* fall back to email */
    }
  }
  return `mailto:?subject=${encodeURIComponent("Lexy — a note")}`;
}

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function Section({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-line py-10">
      <h2 className="mb-4 font-serif text-xl text-ink">{title}</h2>
      {children}
    </section>
  );
}

const note = "text-[15px] leading-relaxed text-muted";

export function Settings() {
  return (
    <div className="mx-auto max-w-xl">
      <PageTitle>Settings</PageTitle>

      <Section id="interests" title="What you're drawn to">
        <p className={`mb-5 ${note}`}>Name a few themes in your own words. Discover leans toward them when it chooses words for you.</p>
        <Interests />
      </Section>

      <Section title="Account">
        <Account />
      </Section>

      <Section title="Your words, as a file">
        <Backups />
      </Section>

      {clerkConfigured && <Checkpoints />}

      <Section title="A note to us">
        <p className={note}>An idea, or a rough edge you noticed? We read everything.</p>
        <a href={feedbackHref()} target="_blank" rel="noreferrer" className={`mt-4 ${btnQuiet}`}>
          Write to us
        </a>
      </Section>
    </div>
  );
}

function Account() {
  if (!clerkConfigured) {
    return <p className={note}>Sign-in isn&apos;t set up on this copy of Lexy, so your words are kept in this browser.</p>;
  }
  return (
    <>
      <SignedOut>
        <p className={note}>Lexy works signed out — your words stay on this device. Sign in to have them on every device, and to use the features that ask Claude.</p>
        <Link href="/sign-in" className={`mt-4 ${btn}`}>
          Sign in
        </Link>
      </SignedOut>
      <SignedIn>
        <div className="flex items-center justify-between gap-4">
          <p className={note}>You&apos;re signed in. Your words sync to your account.</p>
          <UserButton />
        </div>
      </SignedIn>
    </>
  );
}

function Backups() {
  const exportText = useLexicon((s) => s.exportText);
  const exportJson = useLexicon((s) => s.exportLexiconJson);
  const importLexicon = useLexicon((s) => s.importLexicon);
  const [msg, setMsg] = useState<string | null>(null);
  const mergeRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<HTMLInputElement>(null);
  const stamp = () => new Date().toISOString().slice(0, 10);

  function read(e: React.ChangeEvent<HTMLInputElement>, mode: "merge" | "replace") {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = importLexiconFromUnknown(JSON.parse(String(reader.result)));
        if (!data) {
          setMsg("That file isn't a Lexy backup.");
          return;
        }
        if (mode === "replace") {
          if (!window.confirm("Replace every word on this device with the ones in this file?")) return;
          importLexicon(data);
          setMsg("Replaced with the backup.");
        } else {
          importLexicon(mergeLexiconPreferLocal(data, useLexicon.getState()));
          setMsg("Merged. Where a word was in both, this device's version was kept.");
        }
      } catch {
        setMsg("Could not read that file.");
      }
    };
    reader.readAsText(file);
  }

  return (
    <>
      <p className={note}>Take a copy of everything you&apos;ve kept — a plain list to read, or a backup to bring back later.</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" onClick={() => download(`lexy-words-${stamp()}.txt`, exportText(), "text/plain;charset=utf-8")} className={btnQuiet}>
          Download as text
        </button>
        <button type="button" onClick={() => download(`lexy-backup-${stamp()}.json`, exportJson(), "application/json;charset=utf-8")} className={btnQuiet}>
          Download a backup
        </button>
      </div>
      <div className="mt-5 flex flex-wrap gap-x-5">
        <input ref={mergeRef} type="file" accept="application/json,.json" className="sr-only" onChange={(e) => read(e, "merge")} />
        <button type="button" onClick={() => mergeRef.current?.click()} className={textBtn}>
          Merge in a backup
        </button>
        <input ref={replaceRef} type="file" accept="application/json,.json" className="sr-only" onChange={(e) => read(e, "replace")} />
        <button type="button" onClick={() => replaceRef.current?.click()} className={textBtn}>
          Replace with a backup
        </button>
      </div>
      {msg && (
        <p role="status" className="mt-3 text-sm text-ink-soft">
          {msg}
        </p>
      )}
    </>
  );
}

interface Checkpoint {
  id: number;
  created_at: string;
  word_count: number;
}

function when(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

/** Signed in: the account keeps a checkpoint every few hours; restoring only ever adds words back. */
function Checkpoints() {
  const { isLoaded, userId } = useAuth();
  const importLexicon = useLexicon((s) => s.importLexicon);
  const [list, setList] = useState<Checkpoint[] | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoaded || !userId) return;
    let cancelled = false;
    lexyFetch("/api/lexicon/history")
      .then(async (res) => {
        const data = res.ok ? ((await res.json()) as { checkpoints?: Checkpoint[] }) : {};
        if (!cancelled) setList(data.checkpoints ?? []);
      })
      .catch(() => !cancelled && setList([]));
    return () => {
      cancelled = true;
    };
  }, [isLoaded, userId]);

  async function restore(id: number) {
    if (busy != null) return;
    setBusy(id);
    setMsg(null);
    try {
      const res = await lexyFetch(`/api/lexicon/history/${id}`, { method: "POST" });
      if (!res.ok) throw new Error();
      importLexicon((await res.json()) as LexiconData);
      setMsg("Restored. Missing words are back; nothing you have was removed.");
    } catch {
      setMsg("Could not restore that checkpoint — try again in a moment.");
    } finally {
      setBusy(null);
    }
  }

  if (!isLoaded || !userId) return null;

  return (
    <Section title="Checkpoints">
      <p className={note}>Your account keeps a checkpoint every few hours. Restoring brings missing words back and never removes any.</p>
      {list === null && <p className="mt-4 text-sm text-muted">Loading…</p>}
      {list?.length === 0 && <p className="mt-4 text-sm text-muted">None yet — one is saved the next time your words change.</p>}
      {list && list.length > 0 && (
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {list.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-4 py-3">
              <span className="text-[15px] text-ink-soft">
                {when(c.created_at)} · {c.word_count} word{c.word_count === 1 ? "" : "s"}
              </span>
              <button type="button" disabled={busy === c.id} onClick={() => void restore(c.id)} className={textBtn}>
                {busy === c.id ? "Restoring…" : "Restore"}
              </button>
            </li>
          ))}
        </ul>
      )}
      {msg && (
        <p role="status" className="mt-3 text-sm text-ink-soft">
          {msg}
        </p>
      )}
    </Section>
  );
}
