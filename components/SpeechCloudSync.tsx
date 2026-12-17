"use client";

import { lexyFetch } from "@/lib/authFetch";
import { progressOf, useSpeech } from "@/lib/speech/store";
import { mergeProgress, normalizeProgress, sameProgress, syncPlan } from "@/lib/speech/sync";
import type { SpeechProgress } from "@/lib/speech/types";
import { useAuth } from "@clerk/nextjs";
import { useCallback, useEffect, useRef, useState } from "react";

const SYNC_URL = "/api/speech";
const DEBOUNCE_MS = 2000;
const VISIBLE_DEBOUNCE_MS = 600;
const GET_ATTEMPTS = 3;

function hasClerk() {
  return Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Play progress follows the signed-in account. On sign-in (and whenever the tab comes back into
 * view) the account's copy is read and merged with this device's; after that, each change is
 * sent a moment later, and the server merges it in. Nothing is sent until the account's copy has
 * been read once, so a failed read can never push an empty device over a full account.
 */
function SpeechCloudSyncInner() {
  const { userId, isLoaded } = useAuth();
  const [hydrated, setHydrated] = useState(false);
  const [ready, setReady] = useState(false);
  const applying = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inflight = useRef<Promise<unknown> | null>(null);

  useEffect(() => {
    const p = useSpeech.persist;
    if (!p || p.hasHydrated()) {
      setHydrated(true);
      return;
    }
    return p.onFinishHydration(() => setHydrated(true));
  }, []);

  /** Take in a merged copy without it counting as a new change to send. */
  const apply = useCallback((merged: SpeechProgress) => {
    if (sameProgress(progressOf(useSpeech.getState()), merged)) return;
    applying.current = true;
    try {
      useSpeech.getState().replaceProgress(merged);
    } finally {
      applying.current = false;
    }
  }, []);

  const push = useCallback(async (): Promise<boolean> => {
    const prev = inflight.current;
    if (prev) await prev.catch(() => undefined);
    const run = (async () => {
      const res = await lexyFetch(SYNC_URL, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ progress: progressOf(useSpeech.getState()) }),
      });
      if (!res.ok) return false;
      const body = (await res.json()) as { progress?: unknown };
      // Whatever other devices added, merged with anything played while this was on its way.
      apply(mergeProgress(normalizeProgress(body.progress), progressOf(useSpeech.getState())));
      return true;
    })().catch(() => false);
    inflight.current = run;
    try {
      return await run;
    } finally {
      if (inflight.current === run) inflight.current = null;
    }
  }, [apply]);

  const pullMergePush = useCallback(
    async (stop: () => boolean): Promise<boolean> => {
      let res: Response | null = null;
      for (let attempt = 0; attempt < GET_ATTEMPTS && !stop(); attempt++) {
        res = await lexyFetch(SYNC_URL).catch(() => null);
        if (res?.ok) break;
        await sleep(400 * 2 ** attempt);
      }
      if (!res?.ok || stop()) return false;
      const body = (await res.json().catch(() => null)) as { progress?: unknown } | null;
      if (!body) return false;
      const plan = syncPlan(body.progress ? normalizeProgress(body.progress) : null, progressOf(useSpeech.getState()));
      apply(plan.merged);
      if (plan.send) await push();
      return true;
    },
    [apply, push]
  );

  useEffect(() => {
    if (!isLoaded || !userId || !hydrated) {
      setReady(false);
      return;
    }
    let cancelled = false;
    void pullMergePush(() => cancelled).then((ok) => {
      if (!cancelled) setReady(ok);
    });
    return () => {
      cancelled = true;
      setReady(false);
    };
  }, [isLoaded, userId, hydrated, pullMergePush]);

  useEffect(() => {
    if (!ready) return;
    let visibleTimer: ReturnType<typeof setTimeout> | null = null;
    function onVisible() {
      if (document.visibilityState !== "visible") return;
      if (visibleTimer) clearTimeout(visibleTimer);
      visibleTimer = setTimeout(() => void pullMergePush(() => false), VISIBLE_DEBOUNCE_MS);
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      if (visibleTimer) clearTimeout(visibleTimer);
    };
  }, [ready, pullMergePush]);

  useEffect(() => {
    if (!ready) return;
    const unsub = useSpeech.subscribe(() => {
      if (applying.current) return;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        timer.current = null;
        void push();
      }, DEBOUNCE_MS);
    });
    // Leaving the page with a change still waiting: send it now.
    function flush() {
      if (!timer.current) return;
      clearTimeout(timer.current);
      timer.current = null;
      void push();
    }
    window.addEventListener("pagehide", flush);
    return () => {
      unsub();
      window.removeEventListener("pagehide", flush);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [ready, push]);

  return null;
}

export function SpeechCloudSync() {
  if (!hasClerk()) return null;
  return <SpeechCloudSyncInner />;
}
