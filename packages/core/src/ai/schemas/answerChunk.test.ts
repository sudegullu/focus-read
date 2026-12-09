import { describe, expect, it } from "vitest";
import { MAX_CHUNK_TEXT_CHARS, QA_MAX_SOURCES_PER_LINE } from "../../constants";
import { answerChunkSchema } from "./answerChunk";

describe("answerChunkSchema", () => {
  it("parses an answer line and trims its text", () => {
    expect(
      answerChunkSchema.parse({
        type: "answer",
        text: "  Book a slot first.  ",
        sources: [2, 5],
      }),
    ).toEqual({ type: "answer", text: "Book a slot first.", sources: [2, 5] });
  });

  it("defaults missing sources to an empty list", () => {
    expect(answerChunkSchema.parse({ type: "answer", text: "Yes." })).toEqual({
      type: "answer",
      text: "Yes.",
      sources: [],
    });
  });

  it.each([[[0]], [[-1]], [[1.5]], [["1"]]])(
    "rejects the line when sources is %j",
    (sources) => {
      expect(
        answerChunkSchema.safeParse({ type: "answer", text: "Yes.", sources })
          .success,
      ).toBe(false);
    },
  );

  it("keeps only the first source ids instead of rejecting the line", () => {
    const sources = Array.from(
      { length: QA_MAX_SOURCES_PER_LINE + 3 },
      (_, i) => i + 1,
    );
    const parsed = answerChunkSchema.parse({
      type: "answer",
      text: "Yes.",
      sources,
    });

    expect(parsed.type === "answer" && parsed.sources).toEqual(
      sources.slice(0, QA_MAX_SOURCES_PER_LINE),
    );
  });

  it("keeps duplicate ids; removing them is the stream's job", () => {
    const parsed = answerChunkSchema.parse({
      type: "answer",
      text: "Yes.",
      sources: [1, 1],
    });

    expect(parsed.type === "answer" && parsed.sources).toEqual([1, 1]);
  });

  it("rejects empty and whitespace-only text", () => {
    expect(
      answerChunkSchema.safeParse({ type: "answer", text: "   " }).success,
    ).toBe(false);
    expect(
      answerChunkSchema.safeParse({ type: "answer", text: "" }).success,
    ).toBe(false);
  });

  it("accepts text up to the chunk limit and rejects longer", () => {
    expect(
      answerChunkSchema.safeParse({
        type: "answer",
        text: "a".repeat(MAX_CHUNK_TEXT_CHARS),
      }).success,
    ).toBe(true);
    expect(
      answerChunkSchema.safeParse({
        type: "answer",
        text: "a".repeat(MAX_CHUNK_TEXT_CHARS + 1),
      }).success,
    ).toBe(false);
  });

  it("parses notFound", () => {
    expect(answerChunkSchema.parse({ type: "notFound" })).toEqual({
      type: "notFound",
    });
  });

  it("rejects an unknown type", () => {
    expect(
      answerChunkSchema.safeParse({ type: "tldr", text: "Hello" }).success,
    ).toBe(false);
  });
});
