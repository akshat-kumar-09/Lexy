/** The Claude model most Lexy features use — the word stories and the writing tools alike. */
export const LEXY_MODEL = "claude-haiku-4-5";

/**
 * Search, meaning → words: finding the one exact word for a description is the heart of Lexy, so it
 * runs on the strongest model, at low effort so answers come back quickly (and it costs more of the
 * daily allowance — see lib/lexyTasks.ts).
 */
export const LEXY_SEARCH_MODEL = "claude-opus-5-5";
