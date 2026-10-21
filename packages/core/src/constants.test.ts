import { describe, expect, it } from "vitest";
import {
  AI_IDLE_TIMEOUT_MS,
  KEY_VALIDATION_TIMEOUT_MS,
  MAX_INPUT_CHARS,
  READING_WORDS_PER_MINUTE,
} from "./constants";

describe("constants", () => {
  it.each([
    ["MAX_INPUT_CHARS", MAX_INPUT_CHARS],
    ["AI_IDLE_TIMEOUT_MS", AI_IDLE_TIMEOUT_MS],
    ["KEY_VALIDATION_TIMEOUT_MS", KEY_VALIDATION_TIMEOUT_MS],
    ["READING_WORDS_PER_MINUTE", READING_WORDS_PER_MINUTE],
  ])("%s is a positive integer", (_name, value) => {
    expect(Number.isInteger(value)).toBe(true);
    expect(value).toBeGreaterThan(0);
  });
});
