"use client";

import type { LandChange, LandRead, LandRep, LandSituation, LandWhere } from "@/lib/land";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/**
 * Make it land's situations live on this device only. They're the most personal things anyone
 * types into Lexy, so they stay out of cloud sync, and the server keeps none of them.
 */

const MAX_SITUATIONS = 40;
const MAX_POURS = 30;
const MAX_REPS = 50;

function newId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export interface NewSituation {
  who: string;
  change: LandChange | null;
  where: LandWhere | null;
  text: string;
}

interface LandStore {
  situations: LandSituation[];
  create: (s: NewSituation) => string;
  addPour: (id: string, text: string) => void;
  setRead: (id: string, read: LandRead, readOf: number) => void;
  addRep: (id: string, rep: LandRep) => void;
  edit: (id: string, patch: Partial<Pick<LandSituation, "who" | "change" | "where">>) => void;
  remove: (id: string) => void;
}

function touch(list: LandSituation[], id: string, f: (s: LandSituation) => LandSituation): LandSituation[] {
  return list.map((s) => (s.id === id ? { ...f(s), updatedAt: new Date().toISOString() } : s));
}

export const useLand = create<LandStore>()(
  persist(
    (set) => ({
      situations: [],
      create: ({ who, change, where, text }) => {
        const now = new Date().toISOString();
        const id = newId();
        const s: LandSituation = {
          id,
          who: who.trim(),
          change,
          where,
          pours: [{ text: text.trim(), at: now }],
          read: null,
          readOf: 0,
          reps: [],
          createdAt: now,
          updatedAt: now,
        };
        set((st) => ({
          situations: [s, ...st.situations]
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
            .slice(0, MAX_SITUATIONS),
        }));
        return id;
      },
      addPour: (id, text) =>
        set((st) => ({
          situations: touch(st.situations, id, (s) => ({
            ...s,
            pours: [...s.pours, { text: text.trim(), at: new Date().toISOString() }].slice(-MAX_POURS),
          })),
        })),
      setRead: (id, read, readOf) =>
        set((st) => ({ situations: touch(st.situations, id, (s) => ({ ...s, read, readOf })) })),
      addRep: (id, rep) =>
        set((st) => ({
          situations: touch(st.situations, id, (s) => ({ ...s, reps: [rep, ...s.reps].slice(0, MAX_REPS) })),
        })),
      edit: (id, patch) => set((st) => ({ situations: touch(st.situations, id, (s) => ({ ...s, ...patch })) })),
      remove: (id) => set((st) => ({ situations: st.situations.filter((s) => s.id !== id) })),
    }),
    {
      name: "lexy-land",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ situations: s.situations }),
    }
  )
);
