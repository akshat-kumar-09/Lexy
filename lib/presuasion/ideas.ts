import type { Principle, PrincipleId, World, WorldId } from "@/lib/presuasion/types";

export const WORLDS: World[] = [
  { id: "venture", name: "Work and ventures", line: "Cofounders, clients, investors and the people you work with." },
  { id: "friendship", name: "Friendship", line: "The awkward things friends need to be able to say." },
  { id: "love", name: "Love and family", line: "Partners, parents and the people closest to home." },
  { id: "society", name: "Society", line: "Neighbours, strangers, the dinner table and the town hall." },
];

export const WORLD_IDS = WORLDS.map((w) => w.id);

export function isWorldId(v: unknown): v is WorldId {
  return typeof v === "string" && (WORLD_IDS as string[]).includes(v);
}

export function worldOf(id: WorldId): World | undefined {
  return WORLDS.find((w) => w.id === id);
}

export const PRINCIPLES: Principle[] = [
  {
    id: "moment",
    name: "Choose the moment",
    idea: "When and where you raise it decides a lot before you've said a word. Not in passing, not in front of others, not when they're rushed: ask for a time.",
    example: "Can we find twenty minutes this weekend?",
  },
  {
    id: "spotlight",
    name: "Point the spotlight",
    idea: "Whatever you mention first is what they'll weigh most. Open on what matters to you both, not on the grievance.",
    example: "I miss you, and we keep not managing to meet.",
  },
  {
    id: "we",
    name: "Start from “we”",
    idea: "Name what you share, the history, the goal, the side you're on, before the thing you disagree about.",
    example: "We've worked together ten years, and I'd like ten more.",
  },
  {
    id: "ask",
    name: "Ask before you tell",
    idea: "A real question opens people; a statement corners them. Ask for their view, or their leave, before you give yours.",
    example: "What's made you see it that way?",
  },
  {
    id: "weakspot",
    name: "Lead with your weak spot",
    idea: "Own your part, or the drawback, first. Said before they can say it, it makes everything after it easier to believe.",
    example: "You were right to pass last time.",
  },
  {
    id: "advice",
    name: "Ask for advice",
    idea: "Asking for someone's advice brings them alongside you; asking for their verdict sits them across the table as a judge.",
    example: "Could I ask your advice over a coffee?",
  },
];

export const PRINCIPLE_IDS = PRINCIPLES.map((p) => p.id);

export function isPrincipleId(v: unknown): v is PrincipleId {
  return typeof v === "string" && (PRINCIPLE_IDS as string[]).includes(v);
}

export function principleOf(id: PrincipleId): Principle | undefined {
  return PRINCIPLES.find((p) => p.id === id);
}

/** The rule over all of them. */
export const HONEST_OPENING =
  "Only open in a way you'd be glad for them to see through. If it works only because they don't notice it, don't use it.";
