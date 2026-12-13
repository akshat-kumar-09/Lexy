/** The Claude model most Lexy features use — the word stories and the writing tools alike. */
export const LEXY_MODEL = "claude-haiku-4-5";

/**
 * The strongest model, for the few tasks where a fine ear for English is the whole point: finding
 * the one exact word for a meaning, and hearing whether a spoken line is apt. It runs at low effort
 * so answers come back quickly, and costs more of the daily allowance (see lib/lexyTasks.ts).
 */
export const LEXY_DEEP_MODEL = "claude-opus-5-5";
