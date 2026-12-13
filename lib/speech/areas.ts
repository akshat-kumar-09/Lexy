import type { Area, AreaId } from "@/lib/speech/types";

/**
 * The ten areas of everyday speech Play works on. Each comes with a short primer: the idea to
 * study before the games, in a few principles, each with an example.
 */
export const AREAS: readonly Area[] = [
  {
    id: "intensity",
    name: "Beyond very",
    line: "Say how much without leaning on very, really and so.",
    primer: [
      { idea: "“Very” asks the listener to do the work. One exact word does it for them.", example: "very tired → exhausted · very old → ancient" },
      { idea: "Ask what kind of “very” you mean. Big can be vast, towering or hulking.", example: "a lofty ceiling · a vast plain · a hulking van" },
      { idea: "Some words have natural partners. Use them and you sound at home in the language.", example: "bitterly cold · deeply grateful · fast asleep" },
      { idea: "Save the strongest words. If everything is amazing, nothing is. Understatement often says more.", example: "“Not bad at all” after a personal best" },
    ],
  },
  {
    id: "verbs",
    name: "Exact verbs",
    line: "One precise verb in place of a verb and an adverb.",
    primer: [
      { idea: "A verb plus an adverb is often one better verb waiting to be found.", example: "walked slowly → ambled · said quietly → murmured" },
      { idea: "A precise verb carries manner and mood at once. You don't need to explain the feeling.", example: "“She stormed out” tells you she was angry" },
      { idea: "Get, do and make are useful but vague. Swap them when a sharper verb says more.", example: "got a promotion → earned a promotion" },
      { idea: "Don't overreach. The plain exact verb beats the grand one.", example: "“he protested”, not “he expostulated”" },
    ],
  },
  {
    id: "feelings",
    name: "Naming feelings",
    line: "Past happy, sad and angry, to the feeling you actually mean.",
    primer: [
      { idea: "Name a feeling exactly and people understand you — and you understand yourself.", example: "not “bad” but “hurt”, “guilty” or “let down”" },
      { idea: "Ask what kind. Sad because it's over, because you were let down, or because hope has gone?", example: "wistful · disappointed · despondent" },
      { idea: "Mixed feelings deserve two words, or one that holds both.", example: "“relieved, but a little flat” · “bittersweet”" },
      { idea: "Name the feeling, then the cause. It invites understanding, not argument.", example: "“I felt slighted when I wasn't asked.”" },
    ],
  },
  {
    id: "disagree",
    name: "Disagreeing gracefully",
    line: "Holding your ground without raising the temperature.",
    primer: [
      { idea: "Acknowledge before you differ. People hear you once they feel heard.", example: "“I see why you'd say that — I see it differently.”" },
      { idea: "“But” erases what came before it. “And” lets both stand.", example: "“That's fair, and I'd add…”" },
      { idea: "Speak to the idea, not the person.", example: "“The plan has a gap” — not “You missed something”" },
      { idea: "Offer instead of decree. A question leaves room to change your mind — or theirs.", example: "“What if we…?” · “Could it be that…?”" },
    ],
  },
  {
    id: "praise",
    name: "Praise and thanks",
    line: "Thanks and compliments that land, because they're specific.",
    primer: [
      { idea: "Specific beats superlative.", example: "“The way you handled that question” — not “Great job!”" },
      { idea: "Name the effect. It tells them it mattered.", example: "“It saved me a whole afternoon.”" },
      { idea: "Receive praise gracefully. Brushing it off gently rejects the gift.", example: "“Thank you — I'm glad it helped.”" },
      { idea: "One sincere sentence beats three gushing ones.", example: "“Thank you for staying. It meant a lot.”" },
    ],
  },
  {
    id: "asking",
    name: "Asking and declining",
    line: "Requests that are easy to grant, and refusals that leave warmth.",
    primer: [
      { idea: "Make a request easy to say yes to: say what, and by when.", example: "“Could you look over the summary by Thursday?”" },
      { idea: "“Could you” and “Would you mind” are softer than “Can you” — and kinder than “I need you to”.", example: "“Would you mind sending it today?”" },
      { idea: "Decline the request, not the person: thank, say no clearly, offer what you can.", example: "“I can't Saturday — could I bring dinner on Sunday?”" },
      { idea: "Skip the long excuse. A short reason, kindly said, is more graceful than a story.", example: "“I'm afraid I can't make it this time.”" },
    ],
  },
  {
    id: "mixups",
    name: "Words people mix up",
    line: "The pairs that trip up even careful speakers.",
    primer: [
      { idea: "Getting these right is a quiet signal of care. Getting them wrong is the thing people notice.", example: "fewer people · less noise" },
      { idea: "Many have a test. For “Sam and I” or “Sam and me”, drop Sam and listen.", example: "“I am going” → “Sam and I are going”" },
      { idea: "Some sound right only because we hear them so often. Say the whole phrase slowly.", example: "for all intents and purposes · I couldn't care less" },
      { idea: "When in doubt, rephrase around it.", example: "“under ten people” sidesteps fewer and less" },
    ],
  },
  {
    id: "padding",
    name: "Fillers and padding",
    line: "Fewer words, cleaner sentences: losing the tics.",
    primer: [
      { idea: "A pause sounds more confident than “um”, “like” or “you know”. Silence is allowed.", example: "“(pause) That's a good question.”" },
      { idea: "Cut phrases that say nothing.", example: "at this point in time → now · in order to → to" },
      { idea: "Stop apologising for your ideas. “I just think” and “this might be stupid, but” weaken good points.", example: "“What if we tried mornings?”" },
      { idea: "End cleanly. Don't trail off.", example: "“…to get milk.” — not “…milk and stuff”" },
    ],
  },
  {
    id: "linking",
    name: "Linking ideas",
    line: "Connectors that make one thought lead to the next.",
    primer: [
      { idea: "“And then… and then…” makes a list. Connectors make a story or an argument.", example: "“We'd just arrived when it poured, so we left.”" },
      { idea: "Know your families. Contrast, cause and addition each have their words.", example: "that said · which is why · what's more" },
      { idea: "“However” is formal aloud. In speech, “that said” or “even so” sound natural.", example: "“It's pricey. That said, it'll last.”" },
      { idea: "A good connector tells the listener where you're going before you get there.", example: "“On the other hand…”" },
    ],
  },
  {
    id: "smalltalk",
    name: "Small talk with grace",
    line: "Openers, follow-ups and exits that feel natural.",
    primer: [
      { idea: "Ask open questions. They invite a story; closed ones get a yes.", example: "“What's been keeping you busy?” — not “Are you busy?”" },
      { idea: "Follow the thread: pick one detail from their answer and ask about it.", example: "“Portugal! What was the highlight?”" },
      { idea: "Offer a little of yourself, so it isn't an interview.", example: "“Thank you — it was my grandfather's, actually.”" },
      { idea: "Leave warmly. Name the pleasure and give a reason.", example: "“It's been lovely talking — I'll let you get back to it.”" },
    ],
  },
];

export const AREA_IDS = AREAS.map((a) => a.id);

export function areaOf(id: unknown): Area | null {
  return AREAS.find((a) => a.id === id) ?? null;
}

export function isAreaId(v: unknown): v is AreaId {
  return typeof v === "string" && (AREA_IDS as string[]).includes(v);
}
