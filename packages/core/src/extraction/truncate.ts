import { TRUNCATE_BOUNDARY_WINDOW } from "../constants";

export interface TruncateResult {
  text: string;
  truncated: boolean;
}

const SENTENCE_END = /[.!?…]["')\]]?\s/g;

/**
 * Cuts `text` to at most `maxChars`, preferring a paragraph, then sentence, then word
 * boundary near the limit so the model never sees a half sentence.
 */
export function truncateText(text: string, maxChars: number): TruncateResult {
  if (text.length <= maxChars) return { text, truncated: false };

  const slice = text.slice(0, maxChars);
  const minCut = Math.floor(maxChars * (1 - TRUNCATE_BOUNDARY_WINDOW));

  const paragraphEnd = slice.lastIndexOf("\n\n");
  if (paragraphEnd >= minCut)
    return { text: slice.slice(0, paragraphEnd), truncated: true };

  let sentenceEnd = -1;
  for (const match of slice.matchAll(SENTENCE_END)) {
    sentenceEnd = match.index + match[0].length - 1;
  }
  if (sentenceEnd >= minCut)
    return { text: slice.slice(0, sentenceEnd).trimEnd(), truncated: true };

  const wordEnd = slice.lastIndexOf(" ");
  if (wordEnd >= minCut)
    return { text: slice.slice(0, wordEnd), truncated: true };

  return { text: slice, truncated: true };
}
