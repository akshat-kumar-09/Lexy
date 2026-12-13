"use client";

import { field, textBtn } from "@/components/ui";
import { MAX_EXPLORATION_THREADS, useTasteProfile } from "@/lib/store";
import { THREAD_INSPIRATION_EXAMPLES } from "@/lib/threads";
import { useHydrated } from "@/lib/useHydrated";
import { useState } from "react";

/** What you're drawn to, in your own words. Discover leans toward it. */
export function Interests() {
  const hydrated = useHydrated();
  const stored = useTasteProfile((s) => s.threads);
  const threads = hydrated ? stored : [];
  const add = useTasteProfile((s) => s.addThreadsFromInput);
  const remove = useTasteProfile((s) => s.removeThread);
  const [draft, setDraft] = useState("");
  const [ideas, setIdeas] = useState(false);
  const full = threads.length >= MAX_EXPLORATION_THREADS;

  return (
    <div>
      {threads.length > 0 && (
        <ul className="mb-4 flex flex-wrap gap-2">
          {threads.map((t) => (
            <li key={t} className="inline-flex items-center gap-1 rounded-full border border-line py-1 pl-3.5 pr-1 text-sm text-ink">
              {t}
              <button
                type="button"
                onClick={() => remove(t)}
                aria-label={`Remove ${t}`}
                className="grid h-7 w-7 place-items-center rounded-full text-muted hover:bg-wash hover:text-ink"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim() || full) return;
          add(draft);
          setDraft("");
        }}
        className="flex gap-2"
      >
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          disabled={full}
          placeholder={full ? `Up to ${MAX_EXPLORATION_THREADS} — remove one to add another` : "The sea, grief, cooking, old cities…"}
          aria-label="Add something you're drawn to"
          className={field}
        />
        <button type="submit" disabled={!draft.trim() || full} className="shrink-0 rounded-xl border border-line px-4 text-sm text-ink hover:border-muted disabled:opacity-40">
          Add
        </button>
      </form>
      <button type="button" onClick={() => setIdeas((o) => !o)} className={`mt-2 ${textBtn}`}>
        {ideas ? "Hide ideas" : "Need ideas?"}
      </button>
      {ideas && (
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          {THREAD_INSPIRATION_EXAMPLES.slice(0, 24).map((ex) => {
            const on = threads.some((t) => t.toLowerCase() === ex.toLowerCase());
            return (
              <button
                key={ex}
                type="button"
                disabled={on || full}
                onClick={() => add(ex)}
                className="min-h-8 text-sm text-muted hover:text-ink disabled:opacity-40"
              >
                {on ? `${ex} ✓` : `+ ${ex}`}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
