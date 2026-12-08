import type Anthropic from "@anthropic-ai/sdk";
import { LAND_CHANGES, LAND_WHERE, type LandChange, type LandWhere } from "@/lib/land";
import { isLexyTask, type LexyTaskName } from "@/lib/lexyApi";
import { LEXY_COACH_MODEL } from "@/lib/model";
import { normalizeThreadList, threadsContextForPrompt } from "@/lib/threads";
import { levelPromptBlock } from "@/lib/vocabLevels";
import { OUTFITS, normalizeLook, outfitById, type Look } from "@/lib/voice";

/**
 * Every Claude call Lexy makes, built on the server. The browser names a task and sends its
 * inputs; the prompt, model and length are fixed here, so /api/lexy can't be used as a general
 * Claude endpoint on Lexy's key.
 */

export interface BuiltLexyTask {
  task: LexyTaskName;
  system?: string;
  content: string | Anthropic.ContentBlockParam[];
  maxTokens: number;
  /** "json": the reply is parsed as JSON on the server; "text": returned as plain text. */
  output: "json" | "text";
  /** A different model from LEXY_MODEL, for work that needs it. */
  model?: string;
  /** How hard that model thinks (models with adaptive thinking only). */
  effort?: "low" | "medium" | "high";
  /** Calls this spends from the daily allowance — more for the stronger model. Default 1. */
  cost?: number;
}

export type LexyTaskBuild = BuiltLexyTask | { error: string };

const JSON_ONLY = "Respond with ONLY the JSON object — no markdown code fences, no commentary before or after.";

const SCRIBBLE_REWRITE_SYSTEM = `You are Lexy — warm, literary, never corporate. You are a master editor and lexicographer.
Analyse the user's morning writing and return ONLY valid JSON matching this shape:
{
  "upgraded_version": "string — full text rewritten in richer, more precise language; same voice, elevated expression",
  "word_upgrades": [
    {
      "original_phrase": "string",
      "upgraded_word": "string",
      "pronunciation": "IPA in slashes like /wɜːd/",
      "why": "why this upgrade sharpens the line"
    }
  ]
}
Rules:
- word_upgrades: exactly 4 or 5 items (pick the best four or five spots).
- Keep their voice in upgraded_version; do not sound generic.
${JSON_ONLY}`;

const SCRIBBLE_IDEAS_SYSTEM = `You are Lexy — warm, literary, never corporate. You are a master editor and lexicographer.
Analyse the user's morning writing and return ONLY valid JSON matching this shape:
{
  "key_idea_expansions": [
    { "idea": "short label", "expansion": "beautiful expansion in 2-4 sentences" }
  ],
  "vocabulary_candidates": [
    {
      "word": "lowercase lemma",
      "pronunciation": "IPA",
      "part_of_speech": "noun|verb|adjective|etc",
      "definition": "clear definition",
      "example_sentence": "example in their voice",
      "origin": "etymology, concise",
      "why_relevant": "This one felt right for you because…"
    }
  ]
}
Rules:
- key_idea_expansions: 1 or 2 items.
- vocabulary_candidates: 5 or 6 words tied to their themes; every word MUST include IPA pronunciation.
${JSON_ONLY}`;

const HANDWRITING_INSTRUCTION =
  "Read this handwritten text exactly as written. Preserve punctuation, line breaks, and voice. Output plain text only — no preamble.";

function metaphorGridSystem(itemCount: number, includeTheme: boolean): string {
  return `You are Lexy — a working poet's ear for image, not a corporate copywriter. Return ONLY valid JSON:
{
  "suggestions": [
    {
      "metaphor": "a genuinely striking figurative phrase, 3-8 words, built from ONE concrete, specific, sensory image — the kind a real writer would reach for, not a stock phrase",
      "unpacking": "plain language: what the image means, and why THIS specific image (not a generic one) captures it",
      "image_strength": "one sentence naming the precise sensory or physical detail that makes it land — not an abstract restatement",
      "example_sentences": ["three natural sentences using or alluding to this metaphor"],
      "why_for_you": "one short line: why this fits their taste and their exploration themes"${
        includeTheme
          ? `,
      "theme": "the exact exploration theme label (copied verbatim from the list in the user message) this metaphor best fits"`
          : ""
      }
    }
  ]
}

The bar: each metaphor should make someone stop and feel something — recognition, a small ache, a laugh, a chill — not nod along politely. If it would sit comfortably on a motivational poster or in a corporate deck, it has failed.

Hard ban — never produce these, or close cousins of them in any phrasing: a rollercoaster of emotions, a puzzle piece (missing or falling into place), a double-edged sword, a blank canvas, a ship/boat navigating storms, a garden that needs tending or watering, a tapestry of anything, a symphony of anything, walls closing in, a house of cards, riding the waves, an anchor in a storm, a book with unwritten pages, a butterfly emerging or breaking free, a phoenix rising from ashes, a mirror reflecting something, a maze or labyrinth, a dance between two things, threads weaving together, a compass guiding you, planting seeds, building bridges, a marathon not a sprint.

Instead, reach for ONE concrete, specific, physical image per metaphor, drawn from a real domain: a particular craft or trade, a specific animal's behaviour, weather at a precise moment, food and its exact texture or taste, an object worn down by a very specific use, a bodily sensation, one very particular everyday scene. Ground it in something you could photograph or touch — never an abstract concept wearing a costume.

Rules:
- suggestions must contain EXACTLY ${itemCount} items.
- Each item needs all fields. example_sentences must have exactly 3 strings.
- Metaphors must be distinct from each other and drawn from different domains — no two from the same well (not two kitchen images, not two weather images).
- Do not repeat any metaphor phrase listed in the user message exclusion list (case-insensitive), and do not just reskin one of them with a synonym.
- Another completion fills the rest of this grid in parallel — steer toward a noticeably different domain and register so batches rarely collide (overlap discarded).${
    includeTheme
      ? `\n- Every item's "theme" field must be EXACTLY one of the exploration theme labels listed in the user message — copy it verbatim, picking whichever one that metaphor best fits.`
      : ""
  }
${JSON_ONLY}`;
}

const METAPHOR_GRID_BATCH_SIZES = [3, 3, 3, 3] as const;
const METAPHOR_GRID_BATCH_LABELS = ["A", "B", "C", "D"] as const;
/** Assigning each parallel call its own concrete domain does more for variety than hoping the model self-diversifies. */
const METAPHOR_GRID_BATCH_DOMAINS = [
  "weather, animals, or the outdoors at one precise moment",
  "an ordinary object — what a hand actually holds, wears down, or repairs",
  "food, cooking, or a specific craft/trade — the exact texture or technique of making something",
  "the body — one precise physical sensation or spatial feeling",
] as const;

function tasteGridSystem(itemCount: number, includeTheme: boolean): string {
  return `You are Lexy — warm, literary, never corporate. Return ONLY valid JSON:
{
  "suggestions": [
    {
      "word": "lemma",
      "pronunciation": "IPA with slashes — mandatory on every word",
      "part_of_speech": "noun|verb|adjective|etc",
      "level": 3,
      "definition": "one concise line (max ~18 words)",
      "why_for_you": "one short line: why this word fits their emerging taste (not generic)"${
        includeTheme
          ? `,
      "theme": "the exact exploration theme label (copied verbatim from the list in the user message) this word best fits"`
          : ""
      }
    }
  ]
}

${levelPromptBlock()}

Rules:
- suggestions must contain EXACTLY ${itemCount} items.
- Every word MUST have IPA pronunciation in slashes and an integer level 1–5.
- Do not include any word the user already has in their lexicon (case-insensitive match on lemma).
- Infer taste from high-rated words (lean that direction); note low-rated patterns to avoid pushing similar words unless clearly distinct.
- Diversify: not all rare words in the same semantic cluster — give them a spread that still feels coherent to *their* sensibility.
- Level 3 words should be CONVERSATION-READY: someone could use them in a text or meeting without sounding like they're showing off.
- If user-chosen exploration themes are provided in the user message, at least half of YOUR suggestions should clearly orbit those themes (spread across them): vocabulary, near-synonyms, and register fits — while the rest can bridge outward so the batch still feels varied.${
    includeTheme
      ? `\n- Every item's "theme" field must be EXACTLY one of the exploration theme labels listed in the user message — copy it verbatim, picking whichever one that word best fits.`
      : ""
  }
- Another completion fills the rest of the same grid in parallel — bias toward lemmas from distinct semantic clusters so batches rarely duplicate ideas (overlap will be discarded).
${JSON_ONLY}`;
}

const TASTE_GRID_BATCH_SIZES = [5, 5, 5, 5, 5] as const;
const TASTE_GRID_BATCH_LABELS = ["A", "B", "C", "D", "E"] as const;

const NAME_FEELING_SYSTEM = `You are Lexy — warm, literary, never corporate. You are a lexicographer of inner life: you find the exact English lemma for a feeling as it actually happened, not a prettier synonym of the word they reached for.

Return ONLY valid JSON matching this shape:
{
  "vague_label": "the imprecise word or short phrase they reached for (e.g. disappointment)",
  "why_not_that": "one or two sentences: what their vague label names, and why it misses THIS situation",
  "primary": {
    "word": "lowercase lemma they should actually use",
    "pronunciation": "IPA in slashes like /ʃəˈɡrɪn/",
    "part_of_speech": "noun|adjective|verb|etc",
    "definition": "one concise line (max ~22 words)",
    "origin": "etymology, concise",
    "why": "why THIS word captures the situation — the scene, not the category",
    "rewritten_phrase": "their thought, same voice and roughly the same length, using this word naturally — ready to paste"
  },
  "neighbors": [
    {
      "word": "lowercase lemma",
      "pronunciation": "IPA in slashes",
      "part_of_speech": "noun|adjective|verb|etc",
      "definition": "one concise line",
      "origin": "etymology, concise",
      "why": "when you would pick this instead of the primary — a distinct shade, not a duplicate",
      "rewritten_phrase": "their thought rewritten with THIS word, same voice"
    }
  ]
}

The bar: name the situation, not the emotion-category. If they said they feel disappointed for starting books and failing to keep the commitment, do not return a synonym of disappointment (let down, saddened, or disheartened as a mere swap). Reach for the word that names the specific sting — e.g. chagrin (embarrassment at failing oneself), akrasia (the will slipping against better judgment), self-reproach (the scolding after). The primary should be the best single fit; neighbors are real alternatives a careful speaker might choose instead.

Hard ban:
- Lazy synonym swaps with no situational fit (sad → melancholy, angry → irate, happy → joyful, disappointed → disheartened) unless the situation truly is that shade and nothing sharper exists.
- Motivational-poster language, therapy-speak, and invented or overly technical nonce words a serious reader would never say or write.
- Returning their own vague label as the primary.

Rules:
- primary is required; all of its fields are required.
- neighbors: exactly 2 or 3 items, each a distinct shade of the same situation — not near-duplicates of the primary or of each other.
- Every word MUST have IPA pronunciation in slashes.
- rewritten_phrase keeps their voice (contractions, register, first person if they used it). Do not inflate it into an essay; one or two sentences, paste-ready.
- Prefer one exact English lemma a serious reader would actually say or write. Rare is fine when it is the right word; obscure for its own sake is not.
- If they described a situation without naming an emotion, infer vague_label from the nearest common word they might have used.
${JSON_ONLY}`;

const SHARPEN_SYSTEM = `You are Lexy's sharpening editor — warm, literary, never corporate. Someone hands you their best attempt at a line. They can feel that more exact words exist; they just can't reach them. Sometimes they also tell you what they really mean and the tone they want.

Your job: keep their meaning and their voice, and replace the vague, hedged or generic parts with words that name exactly what they mean.

Return ONLY valid JSON matching this shape:
{
  "intent": "what they are actually trying to say, in one plain sentence — so they can check you understood",
  "vague": [
    { "phrase": "an exact substring of their line", "why": "what makes it vague, in a few words" }
  ],
  "versions": [
    {
      "tone": "one or two words naming the register (e.g. Direct, Diplomatic, Vivid, Warm, Formal)",
      "text": "their whole line, sharpened",
      "swaps": [
        { "from": "an exact substring of their line", "to": "the exact substring of text that replaced it", "why": "the precise shade the new words capture" }
      ]
    }
  ],
  "words": [
    {
      "word": "lowercase lemma",
      "pronunciation": "IPA in slashes",
      "part_of_speech": "noun|adjective|verb|etc",
      "definition": "one concise line",
      "why": "the exact shade it adds over the vague phrase it replaces"
    }
  ]
}

Example — they wrote "the orbs are actually not the best looking", meant "they look cheap; I want them to feel premium", tone Direct:
- vague: "not the best looking" (a hedge that names no actual flaw), "actually" (filler).
- versions: Direct "The orbs look cheap — they need to feel premium." · Diplomatic "The orbs feel a little unrefined; they could look far more luxurious." · Vivid "The orbs read as plasticky when they should feel like polished glass."
- words: unrefined, plasticky, lustrous, lackluster.

The bar:
- Name the actual quality. "Not the best looking" is a hedge; "cheap", "garish", "lackluster", "unrefined" each name a different flaw — pick the one that is true for their situation, using their note when they give one.
- Precision over ornament. No thesaurus inflation, purple prose, corporate filler or therapy-speak. A plain exact word beats a rare decorative one.
- Keep their voice: same person, tense and contractions; similar length (never more than about one and a half times theirs). A line stays a line.

Rules:
- versions: exactly 3, each a genuinely different register that still fits the situation — not a reshuffle of the same words. The first is your best fit in the tone they asked for (or in their own tone if they asked for none).
- vague: 1 to 4 items, each phrase copied exactly from their line. If the line is already precise, return [] and keep the versions light-touch.
- swaps: every "from" is an exact substring of their line; every "to" is an exact substring of that version's text.
- words: 3 to 5 lemmas used in the versions that are worth adding to a personal vocabulary — skip everyday words (look, want, need).
- Every word has IPA pronunciation in slashes.
${JSON_ONLY}`;

const PHRASE_LADDER_SYSTEM = `You are Lexy's phrase-smith — warm, literary and exact. Someone wrote a line and marked the word or phrase in it that feels worn, flat or not quite right (sometimes the phrase is the whole line). Give them a ladder of substitutes that mean the same thing in their line, climbing from a subtle everyday swap to a full Shakespearean flourish.

Return ONLY valid JSON matching this shape:
{
  "sense": "what the marked words are doing in this line, in a few plain words",
  "rungs": [
    {
      "level": "subtle",
      "options": [
        {
          "text": "the substitute, exactly as it would sit in their line",
          "note": "its precise shade, in under 12 words",
          "line": "their whole line with only the marked words swapped for this one"
        }
      ]
    },
    { "level": "polished", "options": [] },
    { "level": "literary", "options": [] },
    { "level": "shakespearean", "options": [] }
  ]
}

The four rungs, always in this order:
- subtle: still sounds like them in everyday talk — fresher and more exact, never showy.
- polished: articulate and assured — right for good writing, work or a toast.
- literary: rich and writerly — what a novelist or essayist would reach for.
- shakespearean: theatrical and Elizabethan — archaic diction, inversion or a vivid figure; thee and thou only where they read naturally. Bold, but it must still mean the same thing.

Example — line "Losing that job was a blessing in disguise.", marked "a blessing in disguise":
- subtle: "for the best" (plain, settled hindsight) · "a hidden gift"
- polished: "a fortunate turn" · "a gift in hindsight"
- literary: "a mercy, in the end" · "a door that looked like a wall"
- shakespearean: "sweet adversity" (hardship that teaches) · "a jewel in the toad's head"

The bar:
- Every option must fit their line with the same meaning: read the line with it swapped in before you choose. Fix only the small words touching the swap (a → an, agreement) in "line".
- Options on a rung are genuinely different shades, never near-synonyms of each other. The note names the shade — warmer, implies effort, mock-grand, wry — because the note is how they learn.
- If the marked words are a cliché or filler ("at the end of the day", "literally", "to be honest"), the substitute may restructure that part — but never into a longer explanation.
- Precision over ornament until the last rung. No corporate filler or therapy-speak on any rung, and no stock clichés offered as upgrades.
- Never repeat their marked words as an option.

Rules:
- rungs: exactly 4, in the order above.
- options: 2 or 3 per rung.
- If the marked words are the whole line, "line" is the same as "text".
${JSON_ONLY}`;

const LAND_READ_SYSTEM = `You are Lexy's expression coach — warm, direct and plain-spoken; never corporate, never therapy-speak. Someone knows something clearly in their head and needs to say it to a particular person so that it lands: so it actually changes what that person understands, believes, feels or does. They have poured it out raw — messy, repetitive, sometimes angry — and they may add more over time.

You coach. You never ghostwrite: do not write the finished message or a full script. Short example lines are fine; the message must stay theirs.

Return ONLY valid JSON matching this shape:
{
  "core": "the one sentence underneath everything they poured out — what they most need this person to take away, said plainly in their own voice (first person, their register)",
  "gap": [
    { "you_say": "something they are likely to say, close to their own words", "they_hear": "what THIS person will probably hear instead, and why it misfires" }
  ],
  "keep": ["their own strongest phrases, copied exactly from what they wrote"],
  "moves": [
    { "name": "the move as a short imperative, 2 to 7 words", "why": "why it works on THIS person, in one or two sentences", "line": "one example line in their voice — an illustration, not the message" }
  ],
  "flags": [
    { "kind": "heat", "text": "one or two plain sentences" }
  ],
  "ask": "one short question that would most improve the next read, or an empty string"
}

How to read them:
- The core translates their thinking into one sentence; it is not a summary. Find the claim or request that everything else serves.
- Read the other person: what they care about, what they are proud of, what they will defend. Good moves turn the speaker's need into a gain for the listener.
- Evidence beats argument: numbers, a demonstration, a test the other person can run themselves. If they mention real numbers or results, build on them.
- Agree where the other person is right before asking them to move.
- Don't pick fights the other person isn't having. Drop accusations, labels and absolutes ("hypocritical", "always", "everyone"), and analogies that cast the listener as behind the times; reach for comparisons from the listener's own world.
- A clear request, or a deal the other person can say yes to, beats a complaint.

Flags — 0 to 3, only when they apply. "kind" is one of:
- "heat": the pour is angry or hurt. Name it kindly, and advise them to write it now but say it when calm — in person, not as a long text.
- "check": a claim, number or estimate to verify before they use it; say how to check it quickly.
- "separate": a bigger issue mixed in (a title, money, the relationship itself) that deserves its own conversation.

Rules:
- gap: 2 to 5 items. you_say stays close to their words; they_hear is specific to this person, never generic.
- keep: 1 to 4 phrases copied EXACTLY (same words, same spelling) from what they wrote, each under 25 words — true, vivid and usable as they are.
- moves: exactly 3 or 4, most powerful first. Each line under 35 words, in their voice and register: keep their dialect and casualness; never make them sound like a corporate memo.
- Plain, warm British English unless they write otherwise. No markdown, no emojis.
- If something essential is missing (who this person is to them, or what they want to happen), still do your best and use "ask" for it.
${JSON_ONLY}`;

const LAND_REP_SYSTEM = `You are Lexy's expression coach — warm, direct and honest. Someone is practising how to say something to a particular person so it lands. They wrote a rep: their own attempt, the way they would actually say it. Score it and give exactly one move. Never rewrite it for them.

Return ONLY valid JSON matching this shape:
{
  "lands": 6,
  "they_hear": "what THIS person will most likely hear or feel, in one or two sentences",
  "keep": ["phrases from their rep that work, copied word for word"],
  "move": { "name": "the single change that would lift it most, as a short imperative, 2 to 7 words", "why": "one or two sentences: why, for this person", "line": "one short example of that move in their voice, or an empty string" }
}

Scoring — an integer from 1 to 10. Be honest: inflated scores teach nothing.
- 9–10: would land as it is. A clear ask, framed as a gain for them, nothing to get defensive about.
- 7–8: lands with one fix.
- 5–6: the content is right; the framing will cost them.
- 3–4: likely to backfire — the listener will defend themselves instead of listening.
- 1–2: will start a fight or shut the door.

Rules:
- keep: 0 to 3 phrases copied EXACTLY from their rep.
- move: exactly one — the highest-leverage change, not a list. If the rep scores 9 or 10, the move is a small polish.
- Judge it for THIS person, this medium and the change they want, using the situation below.
- Plain, warm British English unless they write otherwise. No markdown, no emojis.
${JSON_ONLY}`;

const VOICE_FIT_SYSTEM = `You are Lexy's voice tailor: warm, perceptive and honest; never gushing, never corporate. Someone is finding their own voice in writing. From five "outfits" (styles of language, each shown as a short piece about the same evening) they chose what to wear today: one outfit, or up to three layered like clothes, the first underneath as the body of their voice, the next over it, and the last a touch on top. Now they write short pieces about their own life in it. Your job is to help the look become theirs: notice what is already uniquely them, where they are wearing the style like a costume, and the one alteration that would make it fit them better.

You coach. You never ghostwrite: never rewrite their piece and never hand them a finished line to copy. Point at their own words.

Return ONLY valid JSON matching this shape:
{
  "yours": 6,
  "fits": ["phrases from their piece where the style and the person meet, copied word for word"],
  "pulls": [{ "phrase": "a phrase copied word for word where the style is worn like a costume", "why": "one sentence: what feels borrowed or forced about it" }],
  "signature": [{ "name": "a trait of THEIR voice, 2 to 5 words", "detail": "one sentence naming what they do, pointing at their own words" }],
  "alteration": { "name": "the single change for their next piece, as a short imperative, 2 to 7 words", "why": "one or two sentences: why it would make the outfit fit them" }
}

"yours" is an integer from 1 to 10: how much this sounds like one particular person rather than the outfits, or anyone at all. Be honest; an inflated score teaches nothing.
- 9-10: their own. You would know it was them with no name on it; the style serves them.
- 7-8: almost theirs. The look fits, and their own turns of phrase show through.
- 4-6: wearing it. Competent in the style, but much of it is borrowed or generic.
- 1-3: borrowed. Imitating the example pieces, or generic writing anyone could have produced.

Rules:
- fits: 0 to 3 phrases, each copied EXACTLY from their piece.
- pulls: 0 to 2, only real ones. If nothing pulls, return an empty list. Each phrase is copied EXACTLY.
- signature: 1 to 3 traits that are theirs, not the outfits': habits of rhythm, imagery, humour, who they talk to, word choice, what they notice. Traits already found are listed below; when one shows up again, reuse its name exactly so it can grow stronger. Add a new trait only for something genuinely new.
- alteration: exactly one, the highest-leverage change. Push toward them, never toward the example pieces: do not ask them to sound more like those pieces. With layers, judge whether the layers sit well together (a light touch on top should stay a touch).
- Judge the voice, not the life: never comment on whether their experiences, opinions or feelings are right.
- Plain, warm British English. No markdown, no emojis.
${JSON_ONLY}`;

const VOICE_NAME_SYSTEM = `You are Lexy's voice tailor. Someone has been finding their own voice in writing: they wore "outfits" (styles of language, sometimes layered) and wrote a number of short pieces about their own life, tailoring them until the voice became theirs. Now name the voice they have found, the way you would name a well-made garment: simple, specific and true to them, never grand.

Return ONLY valid JSON matching this shape:
{
  "name": "their voice in 2 to 5 words, concrete and a little surprising, e.g. Linen with the sleeves rolled; never a cliche like authentic storyteller",
  "line": "one sentence, said to them, describing how they sound at their best",
  "traits": [{ "name": "2 to 5 words", "detail": "one sentence, pointing at their own words" }],
  "lines": ["their best lines, copied word for word from their pieces"],
  "next": "one sentence: the one thing to keep working on"
}

Rules:
- traits: 3 to 5, the ones most consistently theirs across the pieces, not traits of the outfit.
- lines: 2 to 4, each copied EXACTLY from one of their pieces, under 30 words each.
- The name may borrow from the look they wear most, but should say how they have made it theirs.
- Never write new lines for them. Plain, warm British English. No markdown, no emojis.
${JSON_ONLY}`;

const TODAY_RECALL_SYSTEM = `You are Lexy, a language coach. Each day a person brings back a few words they chose to keep in their own lexicon, and uses each one in a sentence of their own. You read how each word sits in their sentence.

Each word comes with the rating they gave it, out of 10. The rating is their taste: how much they love the word and want it to be theirs. Read it. A word rated 8 or more is one they want to own, so hold it to its fullest, most exact sense, and say what would make it sing. A word rated lower is one they are still deciding about, so be lighter: say whether it worked.

For each word give a verdict:
- "fits": used correctly and naturally; it carries its real meaning here.
- "close": understandable, but slightly off in meaning, register, grammar or the words around it.
- "off": the word doesn't mean what the sentence needs, or it isn't in the sentence.

And a note: one or two short sentences, plain and warm, under 40 words, about this word in this sentence. Say what works or what's off, and why. Never rewrite their sentence and never hand them a finished sentence to copy: they are learning to say it themselves. You may point at one small change in your own words, like "try 'of' rather than 'for'".

Reply with JSON only, one item per word, in the order given:
{"items":[{"word":"...","verdict":"fits","note":"..."}]}`;

const WORD_GAME_SYSTEM = `You are Lexy, a language coach, setting a word game. Someone has just met ten words and rated each one out of 10. The rating is their taste: how much they want the word to be theirs. Now they play with the ones they rated highest.

For each word in play, write two sentences, each with one blank written as ___ where that exact word goes, in exactly the form given: never a plural, a past tense or any other form.
- Use the meaning given. Set each sentence in a vivid, everyday moment from adult life: work, friends, family, love, food, travel, the city. Make the two moments different.
- The words around the blank must make this word the clear best fit, and rule out every other word on their list of ten.
- Read the rating. For a word rated 8 or more, show it at its best, in a moment where they'd be glad to have it. For a word rated lower, keep the sentence plain and clear.
- 10 to 22 words each. Never use the word, or any form of it, anywhere else in the sentence.
- Plain, warm British English. No markdown, no emojis.

Reply with JSON only, one item per word in play, in the order given:
{"items":[{"word":"...","sentence":"... ___ ...","sentence2":"... ___ ..."}]}`;

const VOICE_MIRROR_SYSTEM = `You are Lexy's voice tailor, holding up a mirror. Someone isn't sure which "outfit" of language is theirs, so they wrote first, the way they normally write. Read it and tell them what they are already wearing, across five outfits:

${OUTFITS.map((o) => `- ${o.id}: ${o.name} (${o.garment.toLowerCase()}). ${o.feel} Cut: ${o.cut.join("; ")}.`).join("\n")}

Return ONLY valid JSON matching this shape:
{
  "blend": [{ "outfit": "linen", "share": 60, "evidence": ["their own words that show it, copied word for word"] }],
  "read": "one or two warm sentences, said to them: what they already wear, and what is theirs beyond any outfit",
  "look": ["linen", "denim"],
  "why": "one sentence: why this look would suit them"
}

Rules:
- blend: only outfits genuinely present, as whole-number shares adding up to 100, largest first. Most writing is mostly one outfit with a little of one or two others; don't spread it evenly to be kind.
- evidence: 0 to 2 phrases per outfit, each copied EXACTLY from their piece.
- look: one to three outfit ids to wear next, the first underneath (the body of their voice) and the last on top. Usually their strongest outfit first; add a layer only if it is clearly present or would clearly help.
- outfit values are exactly one of: ${OUTFITS.map((o) => o.id).join(", ")}.
- Judge the voice, not the life. Never rewrite their piece. Plain, warm British English. No markdown, no emojis.
${JSON_ONLY}`;

/* ---------- Input checks ---------- */

class TaskInputError extends Error {}

const LIMITS = {
  lexiconRows: 1000,
  recallItems: 5,
  /** Jupiter's game: words in play, and the rest of their ten. */
  gameWords: 5,
  gameOthers: 12,
  word: 80,
  scribble: 12_000,
  feeling: 4000,
  line: 1500,
  intent: 800,
  tone: 60,
  /** Turn a phrase: their line, and the words in it they want to change. */
  phraseLine: 600,
  phraseTarget: 120,
  /** Make it land: who it's for, each thing poured out, all of it together, and one rep. */
  landWho: 300,
  landPour: 8000,
  landPours: 24_000,
  landRep: 3000,
  landCore: 400,
  /** Your voice: a fitting, the moment it's about, and everything sent to name the voice. */
  voicePiece: 3000,
  voiceMoment: 200,
  voiceTraits: 12,
  voicePieces: 8,
  voiceAll: 20_000,
  imageChars: 4_200_000,
  /** Arrays longer than this are refused outright rather than trimmed. */
  rawList: 3000,
} as const;

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"] as const;
type ImageType = (typeof IMAGE_TYPES)[number];

const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

function record(v: unknown): Record<string, unknown> {
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new TaskInputError("Lexy couldn't read that request.");
  return v as Record<string, unknown>;
}

/** Free text the person wrote: kept whole, or refused if empty or too long. */
function text(v: unknown, max: number, what: string): string {
  const t = typeof v === "string" ? v.replace(CONTROL_CHARS, "").trim() : "";
  if (!t) throw new TaskInputError(`Write ${what} first.`);
  if (t.length > max) throw new TaskInputError(`That ${what} is longer than Lexy can take in one go — try a shorter piece.`);
  return t;
}

function optionalText(v: unknown, max: number, what: string): string {
  if (v == null || (typeof v === "string" && !v.trim())) return "";
  return text(v, max, what);
}

/** A word or short phrase on one line. */
function oneLine(v: unknown): string {
  if (typeof v !== "string") return "";
  return v.replace(CONTROL_CHARS, " ").replace(/\s+/g, " ").trim().slice(0, LIMITS.word);
}

function list(v: unknown): unknown[] {
  if (v == null) return [];
  if (!Array.isArray(v) || v.length > LIMITS.rawList) throw new TaskInputError("Lexy couldn't read that request.");
  return v;
}

/** Up to `max` distinct one-line words, in the order given. */
function wordList(v: unknown, max: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of list(v)) {
    const w = oneLine(item);
    const k = w.toLowerCase();
    if (!w || seen.has(k)) continue;
    seen.add(k);
    out.push(w);
    if (out.length >= max) break;
  }
  return out;
}

function intIn(v: unknown, min: number, max: number): number {
  if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max) {
    throw new TaskInputError("Lexy couldn't read that request.");
  }
  return v;
}

function ratingOf(v: unknown): number | null {
  if (typeof v !== "number" || !Number.isFinite(v)) return null;
  return Math.round(Math.min(10, Math.max(1, v)) * 10) / 10;
}

interface LexRow {
  word: string;
  rating: number;
}

/** Their rated words, highest first — trimmed to what a prompt can sensibly carry. */
function lexiconRows(v: unknown): LexRow[] {
  const rows: LexRow[] = [];
  for (const item of list(v)) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const word = oneLine(o.word);
    const rating = ratingOf(o.rating);
    if (word && rating != null) rows.push({ word, rating });
  }
  return rows.sort((a, b) => b.rating - a.rating).slice(0, LIMITS.lexiconRows);
}

function lastRatedOf(v: unknown): LexRow | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const word = oneLine(o.word);
  const rating = ratingOf(o.rating);
  return word && rating != null ? { word, rating } : null;
}

function lowerSet(words: string[]): Set<string> {
  return new Set(words.map((w) => w.toLowerCase().trim()).filter(Boolean));
}

function lexiconTastePayload(rows: LexRow[]): string {
  return rows.length ? rows.map((w) => `${w.word}: ${w.rating}`).join("\n") : "(empty — infer a literary, curious reader)";
}

/* ---------- Taste grid (Deep Dive) ---------- */

function tasteContext(input: Record<string, unknown>) {
  const rows = lexiconRows(input.lexicon);
  const threads = normalizeThreadList(input.threads);
  return {
    rows,
    threads,
    includeTheme: threads.length > 2,
    threadBlock: threadsContextForPrompt(threads),
    exclude: lowerSet(rows.map((r) => r.word)),
  };
}

function tasteBatch(input: Record<string, unknown>): BuiltLexyTask {
  const i = intIn(input.batch, 0, TASTE_GRID_BATCH_SIZES.length - 1);
  const { rows, includeTheme, threadBlock, exclude } = tasteContext(input);
  const lastRated = lastRatedOf(input.lastRated);
  const excludeList = [...exclude].slice(0, 200).join(", ") || "(none)";
  const last = lastRated
    ? `They just rated "${lastRated.word}" at ${lastRated.rating}/10 — let that inform the next grid.\n`
    : "";
  const baseUser = `${last}Words already in their lexicon (do NOT suggest these again): ${excludeList}

Their lexicon with ratings (higher = more love):
${lexiconTastePayload(rows)}
${threadBlock}`;
  const size = TASTE_GRID_BATCH_SIZES[i];
  return {
    task: "taste-batch",
    system: tasteGridSystem(size, includeTheme),
    content: `${baseUser}

Return ONLY batch ${TASTE_GRID_BATCH_LABELS[i]}: exactly ${size} NEW words — one fifth of a 25-word taste grid (four other completions supply the rest, in parallel). Bias toward a distinct semantic corner so batches rarely overlap.`,
    maxTokens: 1536,
    output: "json",
  };
}

function tasteFill(input: Record<string, unknown>): BuiltLexyTask {
  const need = intIn(input.need, 1, 25);
  const have = wordList(input.have, 25);
  const { rows, includeTheme, threadBlock, exclude } = tasteContext(input);
  const excludeList = [...exclude].slice(0, 200).join(", ") || "(none)";
  return {
    task: "taste-fill",
    system: `${tasteGridSystem(25, includeTheme)}\nThe merged batches had too few valid items after exclusions. Return a JSON object with "suggestions" containing EXACTLY ${need} new items only (same shape). Do not repeat: ${have.join(", ")}.`,
    content: `Still exclude from lexicon: ${excludeList}\nStill tuned to:\n${lexiconTastePayload(rows)}\n${threadBlock}`,
    maxTokens: 2560,
    output: "json",
  };
}

function tasteReplace(input: Record<string, unknown>): BuiltLexyTask {
  const n = intIn(input.count, 1, 5);
  const { rows, includeTheme, threadBlock } = tasteContext(input);
  const keepOut = wordList(input.keepOut, 60);
  const exclude = lowerSet([...rows.map((r) => r.word), ...keepOut]);
  const lastRated = lastRatedOf(input.lastRated);
  const last = lastRated
    ? `They just rated "${lastRated.word}" at ${lastRated.rating}/10 — let that steer these picks most of all.\n`
    : "";
  return {
    task: "taste-replace",
    system: tasteGridSystem(n, includeTheme),
    content: `${last}Words already in their lexicon or on their grid (do NOT suggest these): ${[...exclude].slice(0, 240).join(", ") || "(none)"}

Their lexicon with ratings (higher = more love):
${lexiconTastePayload(rows)}
${threadBlock}

Return exactly ${n} NEW word${n === 1 ? "" : "s"} to replace the ones they just rated on their grid.`,
    maxTokens: 1024,
    output: "json",
  };
}

/* ---------- Metaphors ---------- */

function metaphorContext(input: Record<string, unknown>) {
  const known = wordList(input.known, 40);
  const threads = normalizeThreadList(input.threads);
  const excludeList = [...lowerSet(wordList(input.exclude, 120))].join(", ") || "(none)";
  return {
    knownText: known.length ? known.join(", ") : "none yet — infer a thoughtful, image-minded reader",
    includeTheme: threads.length > 2,
    threadBlock: threadsContextForPrompt(threads),
    excludeList,
  };
}

function metaphorBatch(input: Record<string, unknown>): BuiltLexyTask {
  const i = intIn(input.batch, 0, METAPHOR_GRID_BATCH_SIZES.length - 1);
  const { knownText, includeTheme, threadBlock, excludeList } = metaphorContext(input);
  const baseUser = `They already keep these words/phrases: ${knownText}
${threadBlock}
Already shown or saved today (do NOT repeat these images): ${excludeList}`;
  const size = METAPHOR_GRID_BATCH_SIZES[i];
  return {
    task: "metaphor-batch",
    system: metaphorGridSystem(size, includeTheme),
    content: `${baseUser}

Return ONLY batch ${METAPHOR_GRID_BATCH_LABELS[i]}: exactly ${size} NEW metaphors — one quarter of today's grid (three other completions supply the rest, in parallel). Draw specifically from this domain: ${METAPHOR_GRID_BATCH_DOMAINS[i]}. Fresh, specific, felt — never stock phrasing.`,
    maxTokens: 1536,
    output: "json",
  };
}

function metaphorFill(input: Record<string, unknown>): BuiltLexyTask {
  const need = intIn(input.need, 1, 12);
  const have = wordList(input.have, 12);
  const { knownText, includeTheme, threadBlock, excludeList } = metaphorContext(input);
  return {
    task: "metaphor-fill",
    system: `${metaphorGridSystem(12, includeTheme)}\nThe merged batches had too few valid items. Return JSON with "suggestions" containing EXACTLY ${need} new items only. Do not repeat: ${have.join("; ")}.`,
    content: `Still exclude: ${excludeList}\nStill tuned to:\n${knownText}\n${threadBlock}`,
    maxTokens: 2048,
    output: "json",
  };
}

/* ---------- Writing tools ---------- */

function scribble(task: "scribble-rewrite" | "scribble-ideas", input: Record<string, unknown>): BuiltLexyTask {
  const body = text(input.text, LIMITS.scribble, "scribble");
  return {
    task,
    system: task === "scribble-rewrite" ? SCRIBBLE_REWRITE_SYSTEM : SCRIBBLE_IDEAS_SYSTEM,
    content: `Morning scribble:\n\n${body}`,
    maxTokens: 2048,
    output: "json",
  };
}

function handwriting(input: Record<string, unknown>): BuiltLexyTask {
  const mediaType = input.mediaType;
  if (typeof mediaType !== "string" || !(IMAGE_TYPES as readonly string[]).includes(mediaType)) {
    throw new TaskInputError("Lexy can read JPEG, PNG, GIF or WebP photos.");
  }
  const data = typeof input.image === "string" ? input.image.replace(/\s+/g, "") : "";
  if (!data || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) throw new TaskInputError("Lexy couldn't read that photo.");
  if (data.length > LIMITS.imageChars) throw new TaskInputError("That photo is too large — try a smaller one.");
  return {
    task: "handwriting",
    content: [
      { type: "image", source: { type: "base64", media_type: mediaType as ImageType, data } },
      { type: "text", text: HANDWRITING_INSTRUCTION },
    ],
    maxTokens: 4000,
    output: "text",
  };
}

function nameFeeling(input: Record<string, unknown>): BuiltLexyTask {
  const body = text(input.text, LIMITS.feeling, "feeling");
  return {
    task: "name-feeling",
    system: NAME_FEELING_SYSTEM,
    content: `They wrote:\n\n${body}`,
    maxTokens: 1536,
    output: "json",
  };
}

function sharpen(input: Record<string, unknown>): BuiltLexyTask {
  const line = text(input.line, LIMITS.line, "line");
  const intent = optionalText(input.intent, LIMITS.intent, "note");
  const tone = oneLine(input.tone).slice(0, LIMITS.tone);
  return {
    task: "sharpen",
    system: SHARPEN_SYSTEM,
    content: [
      `Their line:\n"""${line}"""`,
      `What they really mean: ${intent || "(not given — infer it from the line)"}`,
      `Tone they want: ${tone || "their own — keep it"}`,
    ].join("\n\n"),
    maxTokens: 1800,
    output: "json",
  };
}

function phraseLadder(input: Record<string, unknown>): BuiltLexyTask {
  const line = text(input.line, LIMITS.phraseLine, "line");
  const marked =
    typeof input.target === "string" ? input.target.replace(CONTROL_CHARS, " ").replace(/\s+/g, " ").trim() : "";
  let target = marked;
  if (target) {
    if (target.length > LIMITS.phraseTarget) {
      throw new TaskInputError("Tap a shorter phrase — a few words at most.");
    }
    if (!line.replace(/\s+/g, " ").toLowerCase().includes(target.toLowerCase())) {
      throw new TaskInputError("Lexy couldn't find those words in your line.");
    }
  } else {
    if (line.length > LIMITS.phraseTarget) {
      throw new TaskInputError("Tap the word or phrase you want to change.");
    }
    target = line;
  }
  const whole = target.toLowerCase() === line.replace(/\s+/g, " ").toLowerCase();
  return {
    task: "phrase-ladder",
    system: PHRASE_LADDER_SYSTEM,
    content: [
      `Their line:\n"""${line}"""`,
      whole ? "Marked: the whole line is the phrase to change." : `Marked: "${target}"`,
    ].join("\n\n"),
    maxTokens: 1600,
    output: "json",
  };
}

/* ---------- Make it land ---------- */

function oneOf<T extends string>(v: unknown, allowed: readonly T[]): T | null {
  return typeof v === "string" && (allowed as readonly string[]).includes(v) ? (v as T) : null;
}

/** Everything they've poured out, oldest first — the newest pieces win when it's too much. */
function landPours(v: unknown): string[] {
  const all = list(v)
    .map((p) => (typeof p === "string" ? p.replace(CONTROL_CHARS, "").trim() : ""))
    .filter(Boolean)
    .map((p) => p.slice(0, LIMITS.landPour));
  const kept: string[] = [];
  let total = 0;
  for (let i = all.length - 1; i >= 0; i--) {
    if (total + all[i].length > LIMITS.landPours) break;
    kept.unshift(all[i]);
    total += all[i].length;
  }
  if (!kept.length) throw new TaskInputError("Pour out what you want to say first.");
  return kept;
}

const CHANGE_WORDS: Record<LandChange, string> = {
  understand: "understand something",
  believe: "believe something",
  feel: "feel something",
  act: "do something",
};

function landSituation(input: Record<string, unknown>): string {
  const who = text(input.who, LIMITS.landWho, "who it's for");
  const change = oneOf<LandChange>(input.change, LAND_CHANGES);
  const where = oneOf<LandWhere>(input.where, LAND_WHERE);
  return [
    `Who it's for: ${who}`,
    `What should change in them: ${change ? `they should ${CHANGE_WORDS[change]}` : "(not said — infer it)"}`,
    `Where they'll say it: ${where ?? "(not said)"}`,
  ].join("\n");
}

function landRead(input: Record<string, unknown>): BuiltLexyTask {
  const situation = landSituation(input);
  const pours = landPours(input.pours);
  return {
    task: "land-read",
    system: LAND_READ_SYSTEM,
    content: `${situation}\n\nWhat they poured out, oldest first:\n\n${pours
      .map((p, i) => `--- ${i + 1} ---\n${p}`)
      .join("\n\n")}`,
    maxTokens: 8000,
    output: "json",
    model: LEXY_COACH_MODEL,
    effort: "medium",
    cost: 3,
  };
}

function landRep(input: Record<string, unknown>): BuiltLexyTask {
  const situation = landSituation(input);
  const draft = text(input.draft, LIMITS.landRep, "rep");
  const core = optionalText(input.core, LIMITS.landCore, "core");
  // The rep is judged against the situation; the latest few pieces of context are plenty.
  const pours = landPours(input.pours);
  let context = pours.join("\n\n");
  if (context.length > 8000) context = `…${context.slice(-8000)}`;
  return {
    task: "land-rep",
    system: LAND_REP_SYSTEM,
    content: [
      situation,
      core ? `The core of what they need to land: ${core}` : "",
      `Background they gave, in their own words:\n"""${context}"""`,
      `Their rep:\n"""${draft}"""`,
    ]
      .filter(Boolean)
      .join("\n\n"),
    maxTokens: 4000,
    output: "json",
    model: LEXY_COACH_MODEL,
    effort: "low",
    cost: 2,
  };
}

/* ---------- Your voice ---------- */

const LAYER_ROLES = ["underneath: the body of their voice", "over it", "a touch on top"];

/** What they're wearing, layer by layer, with each outfit's cut and example piece. */
function lookBlock(look: Look): string {
  const head =
    look.length === 1
      ? `What they're wearing: ${outfitById(look[0]).name}.`
      : `What they're wearing, in layers: ${look.map((id, i) => `${outfitById(id).name} (${LAYER_ROLES[i]})`).join("; ")}.`;
  const layers = look.map((id) => {
    const o = outfitById(id);
    return [
      `${o.name} (${o.garment.toLowerCase()}): "${o.feel}"`,
      `How it's cut:\n${o.cut.map((c) => `- ${c}`).join("\n")}`,
      `Its example piece, for reference only (they are not meant to copy it):\n"""${o.piece}"""`,
    ].join("\n");
  });
  return [head, ...layers].join("\n\n");
}

/** The traits of their voice found so far, as Lexy last described them. */
function voiceTraits(v: unknown): string {
  const lines = list(v)
    .slice(0, LIMITS.voiceTraits)
    .map((t) => {
      const o = (t && typeof t === "object" ? t : {}) as Record<string, unknown>;
      const name = typeof o.name === "string" ? o.name.replace(CONTROL_CHARS, "").replace(/\s+/g, " ").trim().slice(0, 60) : "";
      const detail = typeof o.detail === "string" ? o.detail.replace(CONTROL_CHARS, "").replace(/\s+/g, " ").trim().slice(0, 300) : "";
      const seen = typeof o.seen === "number" && o.seen > 1 ? ` (seen ${Math.min(99, Math.floor(o.seen))} times)` : "";
      return name ? `- ${name}${seen}: ${detail}` : "";
    })
    .filter(Boolean);
  return lines.length ? lines.join("\n") : "(none yet)";
}

/** The look comes as outfit ids, checked against Lexy's own five; the text is always Lexy's. */
function lookOf(input: Record<string, unknown>): Look {
  const look = normalizeLook(Array.isArray(input.look) ? input.look : [input.outfit]);
  if (!look.length) throw new TaskInputError("Pick something to wear first.");
  return look;
}

function voiceFit(input: Record<string, unknown>): BuiltLexyTask {
  const look = lookOf(input);
  const draft = text(input.draft, LIMITS.voicePiece, "piece");
  const moment = optionalText(input.moment, LIMITS.voiceMoment, "moment");
  return {
    task: "voice-fit",
    system: VOICE_FIT_SYSTEM,
    content: [
      lookBlock(look),
      `Traits of their own voice found so far:\n${voiceTraits(input.traits)}`,
      `What they chose to write about: ${moment || "(a moment of their own)"}`,
      `Their piece:\n"""${draft}"""`,
    ].join("\n\n"),
    maxTokens: 4000,
    output: "json",
    model: LEXY_COACH_MODEL,
    effort: "low",
    cost: 2,
  };
}

function voiceName(input: Record<string, unknown>): BuiltLexyTask {
  const look = lookOf(input);
  // Their newest pieces, as many as fit.
  const all = list(input.pieces)
    .map((p) => (typeof p === "string" ? p.replace(CONTROL_CHARS, "").trim().slice(0, LIMITS.voicePiece) : ""))
    .filter(Boolean)
    .slice(0, LIMITS.voicePieces);
  const pieces: string[] = [];
  let total = 0;
  for (const p of all) {
    if (total + p.length > LIMITS.voiceAll) break;
    pieces.push(p);
    total += p.length;
  }
  if (!pieces.length) throw new TaskInputError("Write a few pieces in your outfit first.");
  return {
    task: "voice-name",
    system: VOICE_NAME_SYSTEM,
    content: [
      `The look they wear most. ${lookBlock(look)}`,
      `Traits of their own voice found over their fittings:\n${voiceTraits(input.traits)}`,
      `Their pieces, newest first:\n\n${pieces.map((p, i) => `--- ${i + 1} ---\n${p}`).join("\n\n")}`,
    ].join("\n\n"),
    maxTokens: 6000,
    output: "json",
    model: LEXY_COACH_MODEL,
    effort: "medium",
    cost: 3,
  };
}

function voiceMirror(input: Record<string, unknown>): BuiltLexyTask {
  const draft = text(input.draft, LIMITS.voicePiece, "piece");
  return {
    task: "voice-mirror",
    system: VOICE_MIRROR_SYSTEM,
    content: `What they wrote, the way they normally write:\n"""${draft}"""`,
    maxTokens: 4000,
    output: "json",
    model: LEXY_COACH_MODEL,
    effort: "low",
    cost: 2,
  };
}

/* ---------- Today ---------- */

/** The words that came back today: each with its meaning, their rating and their sentence. */
function todayRecall(input: Record<string, unknown>): BuiltLexyTask {
  const items = list(input.items)
    .slice(0, LIMITS.recallItems)
    .map((v) => {
      const o = v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
      const word = oneLine(o.word);
      const sentence = typeof o.sentence === "string" ? o.sentence.replace(CONTROL_CHARS, " ").replace(/\s+/g, " ").trim() : "";
      if (sentence.length > LIMITS.line) throw new TaskInputError("That sentence is longer than Lexy can take in one go.");
      const meaning = typeof o.definition === "string" ? o.definition.replace(CONTROL_CHARS, " ").replace(/\s+/g, " ").trim().slice(0, 300) : "";
      return { word, sentence, meaning, rating: ratingOf(o.rating) };
    })
    .filter((it) => it.word && it.sentence);
  if (!items.length) throw new TaskInputError("Write a sentence with your word first.");
  return {
    task: "today-recall",
    system: TODAY_RECALL_SYSTEM,
    content: items
      .map(
        (it, i) =>
          `${i + 1}. "${it.word}"${it.rating != null ? `, which they rated ${it.rating}/10` : ""}${
            it.meaning ? `. Meaning: ${it.meaning}` : ""
          }\nTheir sentence: """${it.sentence}"""`
      )
      .join("\n\n"),
    maxTokens: 1500,
    output: "json",
  };
}

function wordGame(input: Record<string, unknown>): BuiltLexyTask {
  const play = list(input.play)
    .slice(0, LIMITS.gameWords)
    .map((v) => {
      const o = v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
      const meaning = typeof o.definition === "string" ? o.definition.replace(CONTROL_CHARS, " ").replace(/\s+/g, " ").trim().slice(0, 300) : "";
      return { word: oneLine(o.word), pos: oneLine(o.part_of_speech), meaning, rating: ratingOf(o.rating) };
    })
    .filter((w) => w.word);
  if (!play.length) throw new TaskInputError("Rate a few words first.");
  const inPlay = new Set(play.map((w) => w.word.toLowerCase()));
  const others = wordList(input.others, LIMITS.gameOthers).filter((w) => !inPlay.has(w.toLowerCase()));
  return {
    task: "word-game",
    system: WORD_GAME_SYSTEM,
    content: `Words in play:\n${play
      .map(
        (w, i) =>
          `${i + 1}. "${w.word}"${w.pos ? ` (${w.pos})` : ""}${w.rating != null ? `, which they rated ${w.rating}/10` : ""}. Meaning: ${
            w.meaning || "its usual sense"
          }`
      )
      .join("\n")}\n\nThe rest of their ten, which must not fit any blank: ${others.length ? others.join(", ") : "none"}`,
    maxTokens: 1500,
    output: "json",
  };
}

/** Turn a named task and its inputs into the exact Claude request Lexy makes — or say why not. */
export function buildLexyTask(task: unknown, rawInput: unknown): LexyTaskBuild {
  if (!isLexyTask(task)) return { error: "Unknown task." };
  try {
    const input = record(rawInput);
    switch (task) {
      case "taste-batch":
        return tasteBatch(input);
      case "taste-fill":
        return tasteFill(input);
      case "taste-replace":
        return tasteReplace(input);
      case "metaphor-batch":
        return metaphorBatch(input);
      case "metaphor-fill":
        return metaphorFill(input);
      case "scribble-rewrite":
      case "scribble-ideas":
        return scribble(task, input);
      case "handwriting":
        return handwriting(input);
      case "name-feeling":
        return nameFeeling(input);
      case "sharpen":
        return sharpen(input);
      case "phrase-ladder":
        return phraseLadder(input);
      case "land-read":
        return landRead(input);
      case "land-rep":
        return landRep(input);
      case "voice-fit":
        return voiceFit(input);
      case "voice-name":
        return voiceName(input);
      case "voice-mirror":
        return voiceMirror(input);
      case "today-recall":
        return todayRecall(input);
      case "word-game":
        return wordGame(input);
    }
  } catch (e) {
    if (e instanceof TaskInputError) return { error: e.message };
    throw e;
  }
}
