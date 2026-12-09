import { describe, expect, it } from "vitest";
import {
  CHARS_PER_WORD,
  MAX_OUTPUT_TOKENS,
  MIN_OUTPUT_TOKENS,
  SECTION_RANGE,
} from "../constants";
import { outputPlan } from "./outputPlan";

const charsFor = (words: number) => words * CHARS_PER_WORD;

describe("outputPlan", () => {
  it("asks for more sections and a bigger answer as the article grows", () => {
    const short = outputPlan("standard", charsFor(1_000));
    const medium = outputPlan("standard", charsFor(5_000));
    const long = outputPlan("standard", charsFor(10_000));

    expect(short.targetSections).toBeLessThan(medium.targetSections);
    expect(medium.targetSections).toBeLessThan(long.targetSections);
    expect(short.maxOutputTokens).toBeLessThan(long.maxOutputTokens);
  });

  it("gives long articles a fuller TL;DR, more actions, terms and key points", () => {
    const regular = outputPlan("standard", charsFor(2_000));
    const long = outputPlan("standard", charsFor(10_000));

    expect(long.tldr).toBeGreaterThan(regular.tldr);
    expect(long.actionItem).toBeGreaterThan(regular.actionItem);
    expect(long.keyTerm).toBeGreaterThan(regular.keyTerm);
    expect(long.keyPointsPerSection).toBeGreaterThan(
      regular.keyPointsPerSection,
    );
  });

  it("stays within the section range and token limits", () => {
    const tiny = outputPlan("standard", 100);
    const huge = outputPlan("standard", charsFor(1_000_000));

    expect(tiny.targetSections).toBe(SECTION_RANGE.standard.min);
    expect(huge.targetSections).toBe(SECTION_RANGE.standard.max);
    expect(huge.section).toBe(SECTION_RANGE.standard.max);
    expect(tiny.maxOutputTokens).toBeGreaterThanOrEqual(MIN_OUTPUT_TOKENS);
    expect(huge.maxOutputTokens).toBeLessThanOrEqual(MAX_OUTPUT_TOKENS);
  });

  it("keeps the simple version clearly shorter at every length", () => {
    for (const words of [1_000, 5_000, 20_000]) {
      const standard = outputPlan("standard", charsFor(words));
      const simple = outputPlan("simple", charsFor(words));
      expect(simple.targetSections).toBeLessThan(standard.targetSections);
      expect(simple.tldr).toBeLessThan(standard.tldr);
      expect(simple.sentenceWords).toBeLessThan(standard.sentenceWords);
    }
  });
});
