import { describe, expect, it } from "vitest";
import { MAX_KEY_POINTS_PER_SECTION } from "../../constants";
import { readingViewChunkSchema } from "./readingViewChunk";

describe("readingViewChunkSchema", () => {
  it("defaults missing key points to an empty list", () => {
    expect(
      readingViewChunkSchema.parse({
        type: "section",
        title: "T",
        summary: "S",
      }),
    ).toEqual({ type: "section", title: "T", summary: "S", keyPoints: [] });
  });

  it("keeps only the first key points instead of rejecting the section", () => {
    const keyPoints = Array.from({ length: 8 }, (_, i) => `Point ${i}`);
    const parsed = readingViewChunkSchema.parse({
      type: "section",
      title: "T",
      summary: "S",
      keyPoints,
    });

    expect(parsed.type === "section" && parsed.keyPoints).toEqual(
      keyPoints.slice(0, MAX_KEY_POINTS_PER_SECTION),
    );
  });

  it("parses action items and key terms", () => {
    expect(
      readingViewChunkSchema.parse({
        type: "actionItem",
        text: " Book a slot ",
      }),
    ).toEqual({ type: "actionItem", text: "Book a slot" });
    expect(
      readingViewChunkSchema.parse({
        type: "keyTerm",
        term: "API",
        explanation: "A way for programs to talk.",
      }),
    ).toEqual({
      type: "keyTerm",
      term: "API",
      explanation: "A way for programs to talk.",
    });
  });

  it("rejects key terms without an explanation", () => {
    expect(
      readingViewChunkSchema.safeParse({ type: "keyTerm", term: "API" })
        .success,
    ).toBe(false);
  });

  it("rejects sections without a summary", () => {
    expect(
      readingViewChunkSchema.safeParse({ type: "section", title: "T" }).success,
    ).toBe(false);
  });
});
