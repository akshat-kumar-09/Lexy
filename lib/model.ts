/** The Claude model most Lexy features use — browser calls (lib/claude.ts) and server routes alike. */
export const LEXY_MODEL = "claude-haiku-4-5";

/**
 * Make it land's coach: reading a person, what they'll hear and which move will reach them is
 * subtler work than finding a word, so it runs on a stronger model (and costs more of the daily
 * allowance — see lib/lexyTasks.ts).
 */
export const LEXY_COACH_MODEL = "claude-sonnet-5-5";
