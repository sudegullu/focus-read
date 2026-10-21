import {
  CHARS_PER_WORD,
  DETAILED_ARTICLE_WORDS,
  LONG_ARTICLE_WORDS,
  MAX_OUTPUT_TOKENS,
  MIN_OUTPUT_TOKENS,
  OUTPUT_COUNTS,
  OUTPUT_TOKENS_BASE,
  OUTPUT_TOKENS_PER_SECTION,
  SECTION_RANGE,
  SECTION_SLACK,
  WORDS_PER_SECTION,
} from "../constants";
import type { ReadingLevel } from "./types";

export interface OutputPlan {
  /** Sections the prompt asks for. */
  targetSections: number;
  /** Most of each part shown; extra lines from the model are dropped. */
  tldr: number;
  actionItem: number;
  section: number;
  keyTerm: number;
  keyPointsPerSection: number;
  /** Longest sentence the prompt asks for, in words. */
  sentenceWords: number;
  /** Answer token limit sent to the provider. */
  maxOutputTokens: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * How big the summary should be: it grows with the amount of article text sent, so a
 * 10,000-word article gets far more sections than a 1,000-word one.
 */
export function outputPlan(
  readingLevel: ReadingLevel,
  inputChars: number,
): OutputPlan {
  const words = inputChars / CHARS_PER_WORD;
  const range = SECTION_RANGE[readingLevel];
  const counts = OUTPUT_COUNTS[readingLevel];
  const targetSections = clamp(
    Math.round(words / WORDS_PER_SECTION[readingLevel]),
    range.min,
    range.max,
  );
  const sized = words >= LONG_ARTICLE_WORDS ? counts.long : counts.regular;

  return {
    targetSections,
    ...sized,
    section: Math.min(targetSections + SECTION_SLACK, range.max),
    keyPointsPerSection:
      words >= DETAILED_ARTICLE_WORDS
        ? counts.keyPoints.detailed
        : counts.keyPoints.regular,
    sentenceWords: counts.sentenceWords,
    maxOutputTokens: clamp(
      OUTPUT_TOKENS_BASE + targetSections * OUTPUT_TOKENS_PER_SECTION,
      MIN_OUTPUT_TOKENS,
      MAX_OUTPUT_TOKENS,
    ),
  };
}
