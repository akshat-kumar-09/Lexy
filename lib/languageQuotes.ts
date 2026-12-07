/** One inspiring line per main route — the weight of good language. */

const DEFAULT =
  "Expression deepens by wearing language, not only studying it — every choice you keep teaches the next sentence.";

export const ESSENCE_BY_PATH: Record<string, string> = {
  "/":
    "To find the right word is to refuse noise — clarity is courage, and every sentence is a chance to mean exactly what you intend.",
  "/dive":
    "Depth in vocabulary is not snobbery; it is the freedom to nuance what others can only approximate.",
  "/metaphors":
    "Metaphor is how the mind makes bridges — good language lets you see one thing through the lens of another, truly.",
  "/articulate":
    "Describe a feeling in your own words and take the exact one — naming it is how you gain power over it, and tone, body, and breath are part of the sentence.",
  "/sharpen":
    "“The difference between the almost right word and the right word is really a large matter — ’tis the difference between the lightning-bug and the lightning.” — Mark Twain",
  "/phrases": "“Mend your speech a little, lest it may mar your fortunes.” — King Lear",
  "/land":
    "What you mean is half the message; what they hear is the other half — and only the second half changes anything.",
  "/voice":
    "A voice isn't found by copying one; it's tailored, a few lines at a time, until the words fit the person wearing them.",
  "/lexicon":
    "A lexicon you curate is a portrait of your mind: what you keep close is what you are willing to see clearly.",
  "/scribble":
    "First thoughts deserve second sight — revision is not betrayal of voice; it is loyalty to what you almost said.",
  "/today":
    "Every day has a planet, and every planet has a dare: say one thing well today, and tomorrow it is yours.",
  "/start":
    "A little setup now saves a thousand explanations later — let the taps teach what words alone would bury.",
  "/settings":
    "The tools we choose for language shape the thoughts we can have; tending them is tending the inner life.",
  "/sign-in":
    "Sign in, and your words stay yours — continuity of voice across days is how a wardrobe of language grows.",
  "/sign-up":
    "Begin as you mean to go on: with language honest enough to carry the self you are becoming.",
};

export function getEssenceLine(pathname: string | null): string {
  if (!pathname) return DEFAULT;
  const key = pathname.replace(/\/$/, "") || "/";
  if (key.startsWith("/sign-in")) return ESSENCE_BY_PATH["/sign-in"]!;
  if (key.startsWith("/sign-up")) return ESSENCE_BY_PATH["/sign-up"]!;
  if (key.startsWith("/start")) return ESSENCE_BY_PATH["/start"]!;
  return ESSENCE_BY_PATH[key] ?? DEFAULT;
}
