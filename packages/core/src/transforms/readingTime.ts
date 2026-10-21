import { READING_WORDS_PER_MINUTE } from "../constants";

/** Estimated reading time in whole minutes; at least 1 for any non-empty text. */
export function estimateReadingMinutes(wordCount: number): number {
  if (wordCount <= 0) return 0;
  return Math.max(1, Math.round(wordCount / READING_WORDS_PER_MINUTE));
}
