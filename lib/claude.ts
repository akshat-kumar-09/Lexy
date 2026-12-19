import {
  isBlockingLexyError,
  LexyRequestError,
  type LexyErrorCode,
  type LexyTaskName,
} from "@/lib/lexyApi";
import { lexyFetch } from "@/lib/authFetch";
import { normalizePreJudgement } from "@/lib/presuasion/engine";
import type { OpenItem, PreJudgement } from "@/lib/presuasion/types";
import { normalizeRecallCheck, type RecallItem } from "@/lib/recall";
import { cleanQuery, normalizeReverse, type ReverseResult } from "@/lib/search";
import { normalizeGenerated, normalizeJudgement } from "@/lib/speech/engine";
import type { AreaId, ElevateItem, Judgement, SpeechItem } from "@/lib/speech/types";
import { clampVocabLevel } from "@/lib/vocabLevels";
import type {
  DeepDiveResult,
  LexiconWord,
  ScribbleAnalysis,
  TasteGridResponse,
  TasteGridWord,
} from "@/lib/types";

/**
 * Lexy's Claude features, from the browser's side. Each call names a task and sends its inputs to
 * /api/lexy, which builds the prompt on the server (lib/lexyTasks.ts), checks sign-in and the
 * daily allowance, and calls Claude with Lexy's key. Batching, merging and tidying stay here.
 */

const TASK_URL = "/api/lexy";

/** Run one named task. JSON tasks resolve to the parsed reply; handwriting resolves to text. */
async function runTask<T>(task: LexyTaskName, input: Record<string, unknown>): Promise<T> {
  const res = await lexyFetch(TASK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ task, input }),
  });

  const raw = await res.text();
  let body: { data?: unknown; text?: string; error?: string | { message?: string; code?: LexyErrorCode } };
  try {
    body = JSON.parse(raw) as typeof body;
  } catch {
    throw new LexyRequestError(raw.slice(0, 200) || `Lexy error ${res.status}`, res.status);
  }

  if (!res.ok) {
    const err = body.error;
    const message = typeof err === "string" ? err : err?.message;
    const code = typeof err === "object" ? err?.code : undefined;
    throw new LexyRequestError(message || `Lexy error ${res.status}`, res.status, code);
  }
  return (body.data ?? body.text) as T;
}

/** A failed batch is skipped (the fill call covers it) — unless sign-in or the daily limit stopped it. */
function skipUnlessBlocking<T>(fallback: T) {
  return (e: unknown): T => {
    if (isBlockingLexyError(e)) throw e;
    return fallback;
  };
}


export async function readHandwriting(base64: string, mediaType: string): Promise<string> {
  const text = (await runTask<string>("handwriting", { image: base64, mediaType }))?.trim();
  if (!text) throw new Error("Could not read handwriting");
  return text;
}

/** Two parallel completions (rewrite + ideas/vocab) so wall-clock time tracks the slower call instead of one long one. */
export async function analyseScribble(text: string): Promise<ScribbleAnalysis> {
  const [rewrite, ideas] = await Promise.all([
    runTask<Pick<ScribbleAnalysis, "upgraded_version" | "word_upgrades">>("scribble-rewrite", { text }),
    runTask<Pick<ScribbleAnalysis, "key_idea_expansions" | "vocabulary_candidates">>("scribble-ideas", { text }),
  ]);
  return { ...rewrite, ...ideas };
}

function lexiconRows(lexicon: Record<string, LexiconWord>) {
  return Object.values(lexicon).map((w) => ({ word: w.word, rating: w.rating }));
}

function normalizeTasteGridWord(s: TasteGridWord): TasteGridWord {
  return { ...s, level: clampVocabLevel(s.level) };
}

/** Drop level-1 words and cap level-2 — the grid is for upgrades, not basics. */
function filterGridLevels(words: TasteGridWord[]): TasteGridWord[] {
  let twos = 0;
  return words.map(normalizeTasteGridWord).filter((w) => {
    if (w.level === 1) return false;
    if (w.level === 2) {
      twos += 1;
      return twos <= 2;
    }
    return true;
  });
}

function mergeTasteSuggestions(
  batches: TasteGridWord[][],
  exclude: Set<string>
): TasteGridWord[] {
  const seen = new Set<string>();
  const out: TasteGridWord[] = [];
  for (const batch of batches) {
    for (const s of batch) {
      const k = s.word?.toLowerCase().trim();
      if (!k || exclude.has(k) || seen.has(k)) continue;
      seen.add(k);
      out.push(normalizeTasteGridWord(s));
    }
  }
  return out;
}

/** Five parallel batches of five. */
const TASTE_GRID_BATCHES = 5;

/**
 * Exactly 25 words tailored to current ratings. Excludes words already in the lexicon.
 * Call again after each rating so the grid reflects refined taste.
 *
 * Uses five parallel requests (5 words each) instead of one huge completion — wall-clock
 * time tracks the slowest 5-word batch instead of a 25-word (or even 13-word) completion.
 *
 * `onBatch`, if given, fires as soon as each of those five completions lands (and again for the
 * fallback fill, if needed) so the UI can paint words as they arrive instead of waiting for the
 * whole grid.
 */
export async function generateTasteGrid(
  lexicon: Record<string, LexiconWord>,
  context?: { lastRatedWord?: string; lastRating?: number },
  explorationThreads: string[] = [],
  onBatch?: (words: TasteGridWord[]) => void
): Promise<TasteGridResponse> {
  const exclude = new Set(Object.keys(lexicon).map((k) => k.toLowerCase()));
  const lastRated =
    context?.lastRatedWord && context.lastRating != null
      ? { word: context.lastRatedWord, rating: context.lastRating }
      : undefined;
  const shared = { lexicon: lexiconRows(lexicon), threads: explorationThreads };

  const dispatched = new Set<string>();
  function emit(words: TasteGridWord[]) {
    if (!onBatch) return;
    const fresh = words.filter((s) => {
      const k = s.word?.toLowerCase().trim();
      if (!k || exclude.has(k) || dispatched.has(k)) return false;
      dispatched.add(k);
      return true;
    });
    if (fresh.length) onBatch(fresh);
  }

  const batches = await Promise.all(
    Array.from({ length: TASTE_GRID_BATCHES }, (_, batch) =>
      runTask<{ suggestions: TasteGridWord[] }>("taste-batch", { ...shared, batch, lastRated })
        .then((r) => {
          emit(Array.isArray(r?.suggestions) ? r.suggestions : []);
          return r;
        })
        .catch(skipUnlessBlocking({ suggestions: [] as TasteGridWord[] }))
    )
  );

  let filtered = filterGridLevels(
    mergeTasteSuggestions(
      batches.map((b) => (Array.isArray(b?.suggestions) ? b.suggestions : [])),
      exclude
    )
  );

  if (filtered.length < 25) {
    const fill = await runTask<{ suggestions: TasteGridWord[] }>("taste-fill", {
      ...shared,
      need: 25 - filtered.length,
      have: filtered.map((f) => f.word),
    }).catch(skipUnlessBlocking({ suggestions: [] as TasteGridWord[] }));
    const fillWords = Array.isArray(fill?.suggestions) ? fill.suggestions : [];
    emit(fillWords);
    for (const s of fillWords) {
      if (filtered.length >= 25) break;
      const k = s.word?.toLowerCase().trim();
      if (!k || exclude.has(k) || filtered.some((x) => x.word.toLowerCase() === k)) continue;
      const normalized = normalizeTasteGridWord(s);
      if (normalized.level === 1) continue;
      if (normalized.level === 2 && filtered.filter((x) => x.level === 2).length >= 2) continue;
      filtered.push(normalized);
    }
  }

  filtered = filterGridLevels(filtered);
  return { suggestions: filtered.slice(0, 25) };
}

/**
 * A few fresh grid words to take the place of ones just rated — one small call, informed by the
 * ratings so far (and the latest one most of all), so the grid visibly bends toward your taste.
 */
export async function generateTasteReplacements(
  lexicon: Record<string, LexiconWord>,
  count: number,
  keepOut: string[],
  lastRated?: { word: string; rating: number },
  explorationThreads: string[] = []
): Promise<TasteGridWord[]> {
  const n = Math.max(1, Math.min(5, Math.round(count)));
  const exclude = new Set([...Object.keys(lexicon), ...keepOut].map((k) => k.toLowerCase().trim()));

  const r = await runTask<{ suggestions: TasteGridWord[] }>("taste-replace", {
    lexicon: lexiconRows(lexicon),
    threads: explorationThreads,
    keepOut: keepOut.slice(0, 60),
    count: n,
    lastRated,
  });

  const seen = new Set<string>();
  return (Array.isArray(r?.suggestions) ? r.suggestions : [])
    .map(normalizeTasteGridWord)
    .filter((s) => {
      const k = s.word?.toLowerCase().trim();
      if (!k || exclude.has(k) || seen.has(k) || s.level === 1) return false;
      seen.add(k);
      return true;
    })
    .slice(0, n);
}

/** Fill in dual definitions and sources when the model returns a legacy shape. */
export function normalizeDeepDiveResult(raw: DeepDiveResult): DeepDiveResult {
  const reference_definition =
    raw.reference_definition?.trim() || raw.definition?.trim() || "";
  const lexy_definition =
    raw.lexy_definition?.trim() || raw.definition?.trim() || reference_definition;
  return {
    ...raw,
    reference_definition,
    reference_source: raw.reference_source?.trim() || "Oxford English Dictionary",
    lexy_definition,
    pronunciation_source: raw.pronunciation_source?.trim() || "Oxford English Dictionary",
    level: clampVocabLevel(raw.level),
  };
}

/**
 * Words brought back: Lexy reads how each sits in their own sentence. Each word goes with
 * its meaning and the rating they gave it, so Lexy can hold the words they love to a higher bar.
 */
export async function checkRecall(
  items: { word: string; sentence: string; definition: string; rating: number }[]
): Promise<RecallItem[]> {
  const written = items.filter((it) => it.sentence.trim());
  const raw = await runTask<unknown>("recall-check", {
    items: written.map((it) => ({ word: it.word, sentence: it.sentence.trim(), definition: it.definition, rating: it.rating })),
  });
  return normalizeRecallCheck(
    raw,
    items.map((it) => ({ word: it.word, sentence: it.sentence }))
  );
}

/** Meaning → words: the English words that name what they described, best fit first. */
export async function findWords(query: string): Promise<ReverseResult> {
  const q = cleanQuery(query);
  const raw = await runTask<unknown>("reverse", { query: q });
  const result = normalizeReverse(raw, q);
  if (!result.hits.length) throw new Error("Lexy couldn't find a word for that — try describing it another way.");
  return result;
}

/** Say it better: Lexy hears their line against the situation and the plain line it improves on. */
export async function judgeLine(item: ElevateItem, attempt: string): Promise<Judgement> {
  const line = attempt.replace(/\s+/g, " ").trim();
  const raw = await runTask<unknown>("speech-judge", {
    area: item.area,
    context: item.context,
    plain: item.plain,
    models: item.models,
    attempt: line,
  });
  return normalizeJudgement(raw, line);
}

/** Pre-suasion: Lexy reads their opening for a situation (the server looks the situation up). */
export async function judgeOpening(item: OpenItem, attempt: string): Promise<PreJudgement> {
  const line = attempt.replace(/\s+/g, " ").trim();
  const raw = await runTask<unknown>("presuasion-judge", { id: item.id, attempt: line });
  return normalizePreJudgement(raw, line);
}

/** A fresh round for an area, written away from the games already played there. */
export async function writeFreshRound(area: AreaId, avoid: string[]): Promise<SpeechItem[]> {
  const raw = await runTask<unknown>("speech-round", { area, avoid });
  const items = normalizeGenerated(raw, area);
  if (!items.length) throw new Error("Lexy couldn't write a round just now — please try again.");
  return items;
}
