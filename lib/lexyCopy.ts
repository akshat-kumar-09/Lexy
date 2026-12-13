/** Product copy and thresholds — keep UI aligned with behaviour. */

export const FAVOURITE_THRESHOLD = 7.7 as const;

/**
 * Words rated below this are "not for me": still kept as a record (they teach Lexy your taste),
 * but left out of your list and never brought back for review.
 */
export const NOT_FOR_ME_BELOW = 5 as const;
