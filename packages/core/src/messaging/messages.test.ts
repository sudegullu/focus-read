import { describe, expect, it } from "vitest";
import { QA_MAX_QUESTION_CHARS } from "../constants";
import {
  ASK_PAGE_PORT,
  READING_VIEW_PORT,
  askRequestSchema,
  askResponseSchema,
  passageRefSchema,
} from "./messages";

const article = { title: "T", text: "Some text.", wordCount: 2 };

function request(overrides: Record<string, unknown> = {}) {
  return {
    type: "ask",
    question: "What now?",
    article,
    locale: "en",
    ...overrides,
  };
}

describe("ask port", () => {
  it("has its own name, distinct from the reading-view port", () => {
    expect(ASK_PAGE_PORT).toBe("ask-page");
    expect(ASK_PAGE_PORT).not.toBe(READING_VIEW_PORT);
  });
});

describe("askRequestSchema", () => {
  it("trims the question", () => {
    const parsed = askRequestSchema.parse(
      request({ question: "  What should I do first?  " }),
    );

    expect(parsed.question).toBe("What should I do first?");
  });

  it.each(["", "   ", "\n\t "])("rejects the blank question %j", (question) => {
    expect(askRequestSchema.safeParse(request({ question })).success).toBe(
      false,
    );
  });

  it("accepts a question of the maximum length and rejects one more", () => {
    expect(
      askRequestSchema.safeParse(
        request({ question: "a".repeat(QA_MAX_QUESTION_CHARS) }),
      ).success,
    ).toBe(true);
    expect(
      askRequestSchema.safeParse(
        request({ question: "a".repeat(QA_MAX_QUESTION_CHARS + 1) }),
      ).success,
    ).toBe(false);
  });

  it("measures the length after trimming", () => {
    const padded = ` ${"a".repeat(QA_MAX_QUESTION_CHARS)} `;

    expect(
      askRequestSchema.safeParse(request({ question: padded })).success,
    ).toBe(true);
  });

  it("defaults the reading level to standard", () => {
    expect(askRequestSchema.parse(request()).readingLevel).toBe("standard");
  });

  it("keeps an explicit reading level", () => {
    expect(
      askRequestSchema.parse(request({ readingLevel: "simple" })).readingLevel,
    ).toBe("simple");
  });

  it("rejects an unknown locale and a missing article", () => {
    expect(askRequestSchema.safeParse(request({ locale: "de" })).success).toBe(
      false,
    );
    expect(
      askRequestSchema.safeParse(request({ article: undefined })).success,
    ).toBe(false);
  });

  it("rejects another message type", () => {
    expect(
      askRequestSchema.safeParse(request({ type: "generate" })).success,
    ).toBe(false);
  });
});

describe("passageRefSchema", () => {
  it("accepts a valid reference", () => {
    expect(
      passageRefSchema.safeParse({ id: 1, start: 0, end: 10 }).success,
    ).toBe(true);
  });

  it.each([
    [{ id: 0, start: 0, end: 10 }],
    [{ id: 1.5, start: 0, end: 10 }],
    [{ id: 1, start: -1, end: 10 }],
    [{ id: 1, start: 0, end: 10.5 }],
  ])("rejects %j", (ref) => {
    expect(passageRefSchema.safeParse(ref).success).toBe(false);
  });
});

describe("askResponseSchema", () => {
  it("accepts sources", () => {
    const message = {
      type: "sources",
      passages: [
        { id: 1, start: 0, end: 40 },
        { id: 2, start: 41, end: 90 },
      ],
    };

    expect(askResponseSchema.parse(message)).toEqual(message);
  });

  it("accepts an answer line chunk", () => {
    expect(
      askResponseSchema.parse({
        type: "answerChunk",
        chunk: { type: "answer", text: "Do this.", sources: [1] },
      }),
    ).toEqual({
      type: "answerChunk",
      chunk: { type: "answer", text: "Do this.", sources: [1] },
    });
  });

  it("accepts a notFound chunk", () => {
    expect(
      askResponseSchema.parse({
        type: "answerChunk",
        chunk: { type: "notFound" },
      }),
    ).toEqual({ type: "answerChunk", chunk: { type: "notFound" } });
  });

  it("rejects an answer chunk with an invalid source id", () => {
    expect(
      askResponseSchema.safeParse({
        type: "answerChunk",
        chunk: { type: "answer", text: "Do this.", sources: [0] },
      }).success,
    ).toBe(false);
  });

  it("accepts answerDone and keepalive", () => {
    expect(askResponseSchema.parse({ type: "answerDone" })).toEqual({
      type: "answerDone",
    });
    expect(askResponseSchema.parse({ type: "keepalive" })).toEqual({
      type: "keepalive",
    });
  });

  it("accepts errors with and without a retry delay", () => {
    expect(askResponseSchema.parse({ type: "error", code: "no_key" })).toEqual({
      type: "error",
      code: "no_key",
    });
    expect(
      askResponseSchema.parse({
        type: "error",
        code: "rate_limited",
        retryAfterMs: 5_000,
      }),
    ).toEqual({ type: "error", code: "rate_limited", retryAfterMs: 5_000 });
  });

  it("rejects an unknown error code and a negative retry delay", () => {
    expect(
      askResponseSchema.safeParse({ type: "error", code: "boom" }).success,
    ).toBe(false);
    expect(
      askResponseSchema.safeParse({
        type: "error",
        code: "rate_limited",
        retryAfterMs: -1,
      }).success,
    ).toBe(false);
  });

  it("rejects an unknown type", () => {
    expect(askResponseSchema.safeParse({ type: "done" }).success).toBe(false);
    expect(askResponseSchema.safeParse({ type: "chunk" }).success).toBe(false);
  });
});
