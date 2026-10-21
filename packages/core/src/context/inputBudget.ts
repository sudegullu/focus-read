import {
  ANSWER_RESERVE_TOKENS,
  CHARS_PER_TOKEN,
  CHARS_PER_WORD,
  DEFAULT_CONTEXT_TOKENS,
  INPUT_LENGTH_CHARS,
  MIN_INPUT_CHARS,
  PROMPT_OVERHEAD_TOKENS,
} from "../constants";

export const INPUT_LENGTHS = ["short", "medium", "long", "max"] as const;
export type InputLength = (typeof INPUT_LENGTHS)[number];

/** Word counts in labels are rounded to this, so they read as estimates. */
const WORD_ROUNDING = 500;

/** Characters of article text that fit a model's context window, leaving room to answer. */
export function contextBudgetChars(contextTokens: number | undefined): number {
  const usable =
    (contextTokens ?? DEFAULT_CONTEXT_TOKENS) -
    PROMPT_OVERHEAD_TOKENS -
    ANSWER_RESERVE_TOKENS;
  return Math.max(MIN_INPUT_CHARS, usable * CHARS_PER_TOKEN);
}

export interface InputBudget {
  chars: number;
  /** True when the model's context window, not the user's choice, sets the limit. */
  limitedByModel: boolean;
}

/** How much article text to send: the user's choice, capped by what the model can take. */
export function inputBudget(
  length: InputLength,
  contextTokens: number | undefined,
): InputBudget {
  const wanted = INPUT_LENGTH_CHARS[length];
  const fits = contextBudgetChars(contextTokens);
  return { chars: Math.min(wanted, fits), limitedByModel: fits < wanted };
}

/** Rough word count for a character budget, for labels ("about 5,000 words"). */
export function approximateWords(chars: number): number {
  return Math.max(
    WORD_ROUNDING,
    Math.round(chars / CHARS_PER_WORD / WORD_ROUNDING) * WORD_ROUNDING,
  );
}
