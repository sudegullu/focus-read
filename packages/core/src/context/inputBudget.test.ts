import { describe, expect, it } from "vitest";
import {
  ANSWER_RESERVE_TOKENS,
  CHARS_PER_TOKEN,
  DEFAULT_CONTEXT_TOKENS,
  INPUT_LENGTH_CHARS,
  MIN_INPUT_CHARS,
  PROMPT_OVERHEAD_TOKENS,
} from "../constants";
import {
  approximateWords,
  contextBudgetChars,
  inputBudget,
} from "./inputBudget";

describe("contextBudgetChars", () => {
  it("leaves room for the prompt and the answer", () => {
    expect(contextBudgetChars(100_000)).toBe(
      (100_000 - PROMPT_OVERHEAD_TOKENS - ANSWER_RESERVE_TOKENS) *
        CHARS_PER_TOKEN,
    );
  });

  it("assumes a cautious window for unknown models", () => {
    expect(contextBudgetChars(undefined)).toBe(
      contextBudgetChars(DEFAULT_CONTEXT_TOKENS),
    );
  });

  it("never goes below the minimum", () => {
    expect(contextBudgetChars(1_000)).toBe(MIN_INPUT_CHARS);
  });
});

describe("inputBudget", () => {
  it("uses the user's choice when the model has room", () => {
    expect(inputBudget("long", 1_000_000)).toEqual({
      chars: INPUT_LENGTH_CHARS.long,
      limitedByModel: false,
    });
  });

  it("caps the choice at what a small model can take", () => {
    const budget = inputBudget("max", 16_384);
    expect(budget.limitedByModel).toBe(true);
    expect(budget.chars).toBe(contextBudgetChars(16_384));
    expect(budget.chars).toBeLessThan(INPUT_LENGTH_CHARS.max);
  });
});

describe("approximateWords", () => {
  it("rounds to a friendly number", () => {
    expect(approximateWords(30_000)).toBe(5_000);
    expect(approximateWords(100)).toBe(500);
  });
});
