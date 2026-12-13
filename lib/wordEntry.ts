import type { DeepDiveResult, LexiconWord, TasteGridWord, WordSource } from "@/lib/types";

/**
 * Everything known about a word, merged into one lexicon entry: what was saved before wins where
 * the story has nothing, and the story fills in the rest.
 */
export function buildLexiconEntry(args: {
  word: string;
  story: Partial<DeepDiveResult>;
  hint?: Pick<TasteGridWord, "pronunciation" | "part_of_speech" | "definition" | "level"> | null;
  existing?: LexiconWord;
  rating: number;
  sentence?: string;
  source: WordSource;
  today: string;
}): LexiconWord {
  const { word, story, hint, existing, rating } = args;
  const sentence = args.sentence?.trim();
  const entry: LexiconWord = {
    ...existing,
    word,
    pronunciation: story.pronunciation || existing?.pronunciation || hint?.pronunciation || "",
    part_of_speech: story.part_of_speech || existing?.part_of_speech || hint?.part_of_speech || "",
    definition: story.lexy_definition || existing?.definition || hint?.definition || "",
    example: story.example_sentences?.[0] || existing?.example || "",
    origin: story.origin || existing?.origin || "",
    rating,
    added: existing?.added || args.today,
    source: existing?.source || args.source,
    reference_definition: story.reference_definition || existing?.reference_definition,
    reference_source: story.reference_source || existing?.reference_source,
    lexy_definition: story.lexy_definition || existing?.lexy_definition,
    pronunciation_source: story.pronunciation_source || existing?.pronunciation_source,
    level: story.level ?? existing?.level ?? hint?.level,
  };
  if (sentence) entry.user_sentence = sentence;
  else if (args.sentence !== undefined) delete entry.user_sentence;
  return entry;
}

/** True when a saved entry is missing details a finished story could fill. */
export function entryNeedsStory(entry: LexiconWord): boolean {
  return !entry.reference_definition || !entry.origin || !entry.example;
}
