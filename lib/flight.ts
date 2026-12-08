import type { OutfitId } from "@/lib/voice";
import type { PlanetId } from "@/lib/planets";

/**
 * Your first flight: a newcomer crosses the solar system of English, Sun outwards, and wakes each
 * planet with one move that shows its power. Nothing here needs Lexy's AI or a sign-in, so it
 * works on the very first visit.
 *
 * Shared by the server and the browser, so nothing here touches either.
 */

export interface PickOption {
  text: string;
  /** Whether this is the answer the planet is after. */
  right: boolean;
  /** What the planet says when you pick it. */
  reply: string;
}

export type Challenge =
  /** Rate a word: how any word becomes yours. */
  | {
      kind: "rate";
      prompt: string;
      word: { word: string; pronunciation: string; part_of_speech: string; definition: string; example: string; origin: string };
    }
  /** Pick one line. With `seconds`, against the clock. */
  | { kind: "pick"; prompt: string; setup?: string; options: PickOption[]; seconds?: number }
  /** Pick the one that sounds like you: every answer is right, and each is an outfit. */
  | { kind: "voice"; prompt: string; setup: string; options: { text: string; outfit: OutfitId }[] }
  /** Tap the words in order, mildest first. */
  | { kind: "order"; prompt: string; words: string[] }
  /** Tap the words that aren't working until only the sentence is left. */
  | { kind: "cut"; prompt: string; tokens: { text: string; cut?: boolean }[] };

export interface FlightStop {
  planet: PlanetId;
  /** The planet introduces itself, in its own voice. */
  says: string;
  challenge: Challenge;
  /** Said once the move is made: what you just did, and where it lives in Lexy. */
  after: string;
}

export const FLIGHT: readonly FlightStop[] = [
  {
    planet: "sun",
    says: "I'm the Sun. Every word you keep circles me, and I remember how much you love each one.",
    challenge: {
      kind: "rate",
      prompt: "Rate your first word. Slide, and let go.",
      word: {
        word: "luminous",
        pronunciation: "/ˈluːmɪnəs/",
        part_of_speech: "adjective",
        definition: "Full of soft light; glowing, often in a way that moves you.",
        example: "Her face was luminous in the candlelight.",
        origin: "From Latin lumen, light.",
      },
    },
    after:
      "That's how a word becomes yours: you rate it, and Lexy reads your rating to choose what comes next. No dictionary does that. Your words live in My Lexy.",
  },
  {
    planet: "mercury",
    says: "I'm Mercury, the quickest of us. I find the right word while the moment is still there.",
    challenge: {
      kind: "pick",
      prompt: "Ten seconds. Say “very tired”, but fresher.",
      seconds: 10,
      options: [
        { text: "really very tired", right: false, reply: "Two words of padding, and still tired. Quicker!" },
        { text: "running on fumes", right: true, reply: "There it is. Said fast, and it lands." },
        { text: "extremely fatigued", right: false, reply: "Correct, and dull as a form. Mercury wants it alive." },
      ],
    },
    after: "Wit is the right word, right now. Mercury rules Wednesdays, and Turn a phrase is where you practise it.",
  },
  {
    planet: "venus",
    says: "I'm Venus, the brightest thing in your evening sky. I make plain things beautiful.",
    challenge: {
      kind: "pick",
      prompt: "“The house was quiet.” Which line makes the room lean in?",
      options: [
        { text: "The house was very, very quiet.", right: false, reply: "Louder, but not lovelier." },
        { text: "The house held its breath.", right: true, reply: "Yes. Now the quiet is waiting for something." },
        { text: "The house was silent and quiet.", right: false, reply: "The same word twice in two coats." },
      ],
    },
    after: "One image can carry a whole feeling. Venus rules Fridays, and her page is Metaphors.",
  },
  {
    planet: "earth",
    says: "I'm Earth, the only planet with you on it. Here there's no right answer, only yours.",
    challenge: {
      kind: "voice",
      prompt: "Which one sounds like you?",
      setup: "You can't come to a friend's party tonight.",
      options: [
        { text: "Can't make it tonight, sorry. Have a great one.", outfit: "linen" },
        { text: "I've been in pyjamas since six. I'm a lost cause. Have one for me.", outfit: "denim" },
        { text: "I'm sad to miss it. Tell me everything tomorrow?", outfit: "wool" },
      ],
    },
    after: "Earth has no day of its own, because it's where you stand every day. Your voice is where you find yours.",
  },
  {
    planet: "moon",
    says: "I'm the Moon. I move every ocean without touching one. I rule what you feel.",
    challenge: {
      kind: "pick",
      setup: "Your friend got the job you both went for. You're glad for them, and it stings.",
      prompt: "Name it.",
      options: [
        { text: "happy", right: false, reply: "Part of it. But there's a sting you left out." },
        { text: "bittersweet", right: true, reply: "Both at once. That's one more colour you can see now." },
        { text: "angry", right: false, reply: "Too hot for what you feel. Look closer." },
      ],
    },
    after:
      "Every word you hold for a feeling adds a colour to your life. The Moon rules Mondays: Scribble to pour it out, Articulate to name it.",
  },
  {
    planet: "mars",
    says: "I'm Mars. My two moons are called Fear and Dread, and I carry them everywhere. I help you say the hard thing.",
    challenge: {
      kind: "pick",
      setup: "A colleague presented your work as theirs.",
      prompt: "Which line lands?",
      options: [
        { text: "Oh, it's fine, don't worry about it.", right: false, reply: "That's Fear talking. Mars carries it; it doesn't obey it." },
        { text: "You always steal my work!", right: false, reply: "That starts a fight, not a fix." },
        { text: "I'd like my name on the slides I made.", right: true, reply: "Clear, calm, and nobody can argue with it. Landed." },
      ],
    },
    after: "Courage is saying it so it lands. Mars rules Tuesdays, and Make it land is his arena.",
  },
  {
    planet: "jupiter",
    says: "I'm Jupiter, heavier than all the other planets put together. I teach range: everything between two words.",
    challenge: {
      kind: "order",
      prompt: "Tap them from mildest to strongest.",
      words: ["tepid", "warm", "hot", "scorching"],
    },
    after: "The more of the range you hold, the more exactly you can say it. Jupiter rules Thursdays, and Deep Dive is his.",
  },
  {
    planet: "saturn",
    says: "I'm Saturn. My rings are hundreds of thousands of kilometres wide and about ten metres thick. Nothing extra.",
    challenge: {
      kind: "cut",
      prompt: "Tap the three words that aren't working.",
      tokens: [
        { text: "I" },
        { text: "just", cut: true },
        { text: "really", cut: true },
        { text: "think" },
        { text: "we" },
        { text: "should" },
        { text: "basically", cut: true },
        { text: "leave" },
        { text: "now." },
      ],
    },
    after: "Exactly what you mean, and nothing more. Saturn rules Saturdays, and Sharpen is his workshop.",
  },
];

/** What's left of a sentence once the cut words are gone. */
export function afterCut(tokens: readonly { text: string; cut?: boolean }[]): string {
  return tokens
    .filter((t) => !t.cut)
    .map((t) => t.text)
    .join(" ");
}

/* ---------- Seen it yet? ---------- */

export const FLIGHT_FLOWN_KEY = "lexy-first-flight-v1";
/** Ask the mounted FirstFlight to take off. */
export const OPEN_FLIGHT_EVENT = "lexy:open-flight";

export function hasFlown(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(FLIGHT_FLOWN_KEY) === "1";
  } catch {
    return true;
  }
}

/** Said once a flight lands or is skipped, so Home can stop inviting them. */
export const FLOWN_EVENT = "lexy:flown";

export function markFlown(): void {
  try {
    window.localStorage.setItem(FLIGHT_FLOWN_KEY, "1");
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(FLOWN_EVENT));
}

/** Take off. Straight from the welcome story, which has just said what the flight is, skip to the Sun. */
export function openFlight(opts: { fromWelcome?: boolean } = {}): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(OPEN_FLIGHT_EVENT, { detail: { fromWelcome: Boolean(opts.fromWelcome) } }));
}
