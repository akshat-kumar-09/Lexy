"use client";

import {
  mergeTraits,
  migrateVoiceState,
  normalizeLook,
  recordDay,
  type Look,
  type MirrorRead,
  type NamedVoice,
  type VoiceFitting,
  type VoiceTrait,
  type WornDay,
} from "@/lib/voice";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/**
 * Your voice lives on this device only, like Make it land: the fittings are pieces of people's
 * own lives, so they stay out of cloud sync and the server keeps none of them.
 */

const MAX_FITTINGS = 60;
const MAX_MIRRORS = 12;

interface VoiceStore {
  /** What they're wearing: one to three layers, or none while they're still trying things on. */
  look: Look;
  /** The local date (YYYY-MM-DD) they last chose or kept their look — a new day asks again. */
  lookDate: string;
  /** What they wore, day by day. Newest first. */
  days: WornDay[];
  /** Newest first. */
  fittings: VoiceFitting[];
  traits: VoiceTrait[];
  voice: NamedVoice | null;
  /** Mirror reads, newest first. */
  mirrors: MirrorRead[];
  /** Which moment to suggest next. */
  momentAt: number;
  /** Put a look on for today. Changing it keeps every fitting and trait: they're theirs, not the outfit's. */
  wear: (look: Look, date: string) => void;
  addFitting: (f: VoiceFitting, date: string) => void;
  addMirror: (m: MirrorRead) => void;
  nextMoment: () => void;
  setVoice: (v: NamedVoice) => void;
}

export const useVoice = create<VoiceStore>()(
  persist(
    (set) => ({
      look: [],
      lookDate: "",
      days: [],
      fittings: [],
      traits: [],
      voice: null,
      mirrors: [],
      momentAt: 0,
      wear: (look, date) => {
        const l = normalizeLook(look);
        if (!l.length) return;
        set((st) => ({ look: l, lookDate: date, days: recordDay(st.days, date, l) }));
      },
      addFitting: (f, date) =>
        set((st) => ({
          fittings: [f, ...st.fittings].slice(0, MAX_FITTINGS),
          traits: mergeTraits(st.traits, f.signature, f.at),
          days: recordDay(st.days, date, f.look),
          momentAt: st.momentAt + 1,
        })),
      addMirror: (m) => set((st) => ({ mirrors: [m, ...st.mirrors].slice(0, MAX_MIRRORS) })),
      nextMoment: () => set((st) => ({ momentAt: st.momentAt + 1 })),
      setVoice: (v) => set({ voice: v }),
    }),
    {
      name: "lexy-voice",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      migrate: (saved, version) => (version < 1 ? migrateVoiceState(saved) : saved) as VoiceStore,
      partialize: (s) => ({
        look: s.look,
        lookDate: s.lookDate,
        days: s.days,
        fittings: s.fittings,
        traits: s.traits,
        voice: s.voice,
        mirrors: s.mirrors,
        momentAt: s.momentAt,
      }),
    }
  )
);
