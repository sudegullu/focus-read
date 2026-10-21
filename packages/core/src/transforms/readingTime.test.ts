import { describe, expect, it } from "vitest";
import { READING_WORDS_PER_MINUTE } from "../constants";
import { estimateReadingMinutes } from "./readingTime";

describe("estimateReadingMinutes", () => {
  it("returns 0 for empty text", () => {
    expect(estimateReadingMinutes(0)).toBe(0);
  });

  it("rounds up very short text to 1 minute", () => {
    expect(estimateReadingMinutes(10)).toBe(1);
  });

  it("rounds to the nearest minute", () => {
    expect(estimateReadingMinutes(READING_WORDS_PER_MINUTE * 5.4)).toBe(5);
  });
});
