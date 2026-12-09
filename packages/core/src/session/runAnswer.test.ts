import { describe, expect, it, vi } from "vitest";
import { AIProviderError } from "../ai/errors";
import type { AnswerChunk } from "../ai/schemas/answerChunk";
import type { AIProvider, AnswerInput, GenerationOptions } from "../ai/types";
import {
  MAX_INPUT_CHARS,
  QA_MAX_CONTEXT_CHARS,
  RETRIEVAL_PASSAGE_CHARS,
} from "../constants";
import type { AskRequest, AskResponse } from "../messaging/messages";
import { fromArray } from "../test/helpers";
import { type AnswerSessionDeps, runAnswer } from "./runAnswer";

const ANSWER: AnswerChunk = {
  type: "answer",
  text: "Do it first.",
  sources: [1],
};

const SHORT_TEXT = "First paragraph here.\n\nSecond paragraph there.";

function request(overrides: Partial<AskRequest["article"]> = {}): AskRequest {
  return {
    type: "ask",
    question: "What should I do first?",
    article: {
      title: "Title",
      text: SHORT_TEXT,
      wordCount: 6,
      lang: "en",
      ...overrides,
    },
    locale: "tr",
    readingLevel: "standard",
  };
}

function fakeProvider(
  answer: (
    input: AnswerInput,
    options: GenerationOptions,
  ) => AsyncIterable<AnswerChunk>,
): AIProvider {
  return {
    id: "nvidia",
    validateKey: () => Promise.resolve({ ok: true }),
    listModels: () => Promise.resolve({ ok: true, models: [] }),
    generateReadingView: () => fromArray([]),
    answerQuestion: answer,
  };
}

function failingStream(error: Error): AsyncIterable<AnswerChunk> {
  return {
    [Symbol.asyncIterator]: () => ({ next: () => Promise.reject(error) }),
  };
}

function run(
  overrides: Partial<AnswerSessionDeps> = {},
  ask: AskRequest = request(),
  signal = new AbortController().signal,
): Promise<AskResponse[]> {
  const messages: AskResponse[] = [];
  const deps: AnswerSessionDeps = {
    getApiKey: () => Promise.resolve("key"),
    provider: fakeProvider(() => fromArray([ANSWER])),
    emit: (message) => messages.push(message),
    ...overrides,
  };
  return runAnswer(ask, deps, signal).then(() => messages);
}

/** `count` paragraphs of about 400 characters each, numbered so passages are distinguishable. */
function longArticle(count: number, special?: { index: number; word: string }) {
  return Array.from({ length: count }, (_, index) => {
    const marker = special?.index === index ? ` ${special.word}` : "";
    return `Paragraph number ${String(index)}${marker} ${"filler text ".repeat(32)}`.trim();
  }).join("\n\n");
}

describe("runAnswer early errors", () => {
  it("asks for a key and does not call the provider", async () => {
    const answer = vi.fn();

    const messages = await run({
      getApiKey: () => Promise.resolve(undefined),
      provider: fakeProvider(answer),
    });

    expect(messages).toEqual([{ type: "error", code: "no_key" }]);
    expect(answer).not.toHaveBeenCalled();
  });

  it("asks for a model when the provider has no default and none was chosen", async () => {
    const answer = vi.fn();

    const messages = await run({
      modelRequired: true,
      provider: fakeProvider(answer),
    });

    expect(messages).toEqual([{ type: "error", code: "no_model" }]);
    expect(answer).not.toHaveBeenCalled();
  });

  it("reports no_content for an empty article and does not call the provider", async () => {
    const answer = vi.fn();

    const messages = await run(
      { provider: fakeProvider(answer) },
      request({ text: "  \n\n \t " }),
    );

    expect(messages).toEqual([{ type: "error", code: "no_content" }]);
    expect(answer).not.toHaveBeenCalled();
  });

  it("checks the key before the model and the model before the content", async () => {
    expect(
      await run(
        {
          getApiKey: () => Promise.resolve(undefined),
          modelRequired: true,
        },
        request({ text: "" }),
      ),
    ).toEqual([{ type: "error", code: "no_key" }]);
    expect(await run({ modelRequired: true }, request({ text: "" }))).toEqual([
      { type: "error", code: "no_model" },
    ]);
  });

  it("accepts a required model once one is set", async () => {
    const messages = await run({ modelRequired: true, model: "m" });

    expect(messages.at(-1)).toEqual({ type: "answerDone" });
  });
});

describe("runAnswer streaming", () => {
  it("emits sources, then the answer chunks, then answerDone", async () => {
    const notFound: AnswerChunk = { type: "notFound" };
    const messages = await run({
      provider: fakeProvider(() => fromArray([ANSWER, notFound])),
    });

    expect(messages).toEqual([
      {
        type: "sources",
        passages: [{ id: 1, start: 0, end: SHORT_TEXT.length }],
      },
      { type: "answerChunk", chunk: ANSWER },
      { type: "answerChunk", chunk: notFound },
      { type: "answerDone" },
    ]);
  });

  it("emits answerDone even when the provider yields nothing", async () => {
    const messages = await run({ provider: fakeProvider(() => fromArray([])) });

    expect(messages.map((message) => message.type)).toEqual([
      "sources",
      "answerDone",
    ]);
  });

  it("sends the whole article as passages when it fits the budget", async () => {
    let received: AnswerInput | undefined;
    const text = longArticle(3);

    const messages = await run(
      {
        provider: fakeProvider((input) => {
          received = input;
          return fromArray([]);
        }),
      },
      request({ text }),
    );

    expect(received?.partial).toBe(false);
    expect(received?.passages.map((passage) => passage.text).join("\n\n")).toBe(
      text,
    );
    const sources = messages[0];
    expect(sources?.type === "sources" && sources.passages.length).toBe(
      received?.passages.length,
    );
  });

  it("sends only the best-matching passages of a long article, marked partial", async () => {
    let received: AnswerInput | undefined;
    const text = longArticle(60, { index: 41, word: "zebra" });
    expect(text.length).toBeGreaterThan(QA_MAX_CONTEXT_CHARS);

    const messages = await run(
      {
        provider: fakeProvider((input) => {
          received = input;
          return fromArray([ANSWER]);
        }),
      },
      { ...request({ text }), question: "Where is the zebra?" },
    );

    expect(received?.partial).toBe(true);
    const sent = received?.passages ?? [];
    const sentChars = sent.reduce(
      (sum, passage) => sum + passage.text.length,
      0,
    );
    expect(sentChars).toBeLessThanOrEqual(QA_MAX_CONTEXT_CHARS);
    expect(sent.some((passage) => passage.text.includes("zebra"))).toBe(true);

    const sources = messages[0];
    expect(sources?.type).toBe("sources");
    if (sources?.type !== "sources") return;
    expect(sources.passages.map((ref) => ref.id)).toEqual(
      sent.map((passage) => passage.id),
    );
    for (const ref of sources.passages) {
      const passage = sent.find((candidate) => candidate.id === ref.id);
      expect(text.slice(ref.start, ref.end)).toBe(passage?.text);
    }
    // A subset, not the whole article.
    expect(sources.passages.length).toBeLessThan(text.split("\n\n").length);
  });

  it("emits sources before any answer chunk and answerDone last", async () => {
    const text = longArticle(60);

    const types = (
      await run(
        {
          provider: fakeProvider(() =>
            fromArray([
              ANSWER,
              ANSWER,
              { type: "answer", text: "More.", sources: [] },
            ]),
          ),
        },
        request({ text }),
      )
    ).map((message) => message.type);

    expect(types[0]).toBe("sources");
    expect(types.at(-1)).toBe("answerDone");
    expect(types.filter((type) => type === "sources")).toHaveLength(1);
    expect(types.filter((type) => type === "answerChunk")).toHaveLength(3);
    expect(types.indexOf("answerChunk")).toBeGreaterThan(0);
  });

  it("passes title, question, language, reading level and UI language to the provider", async () => {
    let received: AnswerInput | undefined;

    await run(
      {
        provider: fakeProvider((input) => {
          received = input;
          return fromArray([]);
        }),
      },
      { ...request(), readingLevel: "simple" },
    );

    expect(received).toMatchObject({
      title: "Title",
      question: "What should I do first?",
      lang: "en",
      outputLocale: "tr",
      readingLevel: "simple",
      partial: false,
    });
  });
});

describe("runAnswer budget", () => {
  const text = longArticle(30);

  async function sentChars(overrides: Partial<AnswerSessionDeps>) {
    let sent = 0;
    await run(
      {
        ...overrides,
        provider: fakeProvider((input) => {
          sent = input.passages.reduce(
            (sum, passage) => sum + passage.text.length,
            0,
          );
          return fromArray([]);
        }),
      },
      request({ text }),
    );
    return sent;
  }

  it("never sends more than QA_MAX_CONTEXT_CHARS, whatever the model could take", async () => {
    const sent = await sentChars({ maxInputChars: 200_000 });

    expect(sent).toBeLessThanOrEqual(QA_MAX_CONTEXT_CHARS);
    expect(sent).toBeGreaterThan(QA_MAX_CONTEXT_CHARS / 2);
  });

  it("follows a smaller model-aware budget", async () => {
    const budget = 3_000;

    const sent = await sentChars({ maxInputChars: budget });

    expect(sent).toBeLessThanOrEqual(budget);
    expect(sent).toBeGreaterThan(0);
  });

  it("defaults to MAX_INPUT_CHARS without a model-aware budget", async () => {
    const sent = await sentChars({});

    expect(sent).toBeLessThanOrEqual(MAX_INPUT_CHARS);
    expect(sent).toBeGreaterThan(MAX_INPUT_CHARS / 2);
  });

  it("always leaves room for one passage, however small the budget", async () => {
    const sent = await sentChars({ maxInputChars: 10 });

    expect(sent).toBeGreaterThan(0);
    expect(sent).toBeLessThanOrEqual(RETRIEVAL_PASSAGE_CHARS);
  });
});

describe("runAnswer model option", () => {
  it("passes the key and signal, and the model when one is set", async () => {
    const controller = new AbortController();
    let options: GenerationOptions | undefined;

    await run(
      {
        model: "my-model",
        provider: fakeProvider((_input, received) => {
          options = received;
          return fromArray([]);
        }),
      },
      request(),
      controller.signal,
    );

    expect(options).toEqual({
      apiKey: "key",
      signal: controller.signal,
      model: "my-model",
    });
  });

  it("leaves the model out when none is set", async () => {
    let options: GenerationOptions | undefined;

    await run({
      provider: fakeProvider((_input, received) => {
        options = received;
        return fromArray([]);
      }),
    });

    expect(options).toBeDefined();
    expect(options).not.toHaveProperty("model");
  });
});

describe("runAnswer errors", () => {
  it("forwards provider errors with their retry delay", async () => {
    const messages = await run({
      provider: fakeProvider(() =>
        failingStream(
          new AIProviderError("rate_limited", { retryAfterMs: 5_000 }),
        ),
      ),
    });

    expect(messages.at(-1)).toEqual({
      type: "error",
      code: "rate_limited",
      retryAfterMs: 5_000,
    });
    expect(messages.map((message) => message.type)).not.toContain("answerDone");
  });

  it("forwards provider errors without a retry delay", async () => {
    const messages = await run({
      provider: fakeProvider(() =>
        failingStream(new AIProviderError("invalid_output")),
      ),
    });

    expect(messages.at(-1)).toEqual({ type: "error", code: "invalid_output" });
  });

  it("keeps chunks already streamed before an error", async () => {
    async function* partial(): AsyncGenerator<AnswerChunk> {
      await Promise.resolve();
      yield ANSWER;
      throw new AIProviderError("timeout");
    }

    const messages = await run({ provider: fakeProvider(() => partial()) });

    expect(messages.map((message) => message.type)).toEqual([
      "sources",
      "answerChunk",
      "error",
    ]);
  });

  it("maps unexpected errors to unknown and reports them to the diagnostics hook", async () => {
    const failure = new Error("boom");
    const onError = vi.fn();

    const messages = await run({
      onError,
      provider: fakeProvider(() => failingStream(failure)),
    });

    expect(messages.at(-1)).toEqual({ type: "error", code: "unknown" });
    expect(onError).toHaveBeenCalledWith(failure);
  });

  it("reports provider errors to the diagnostics hook", async () => {
    const failure = new AIProviderError("quota_exceeded");
    const onError = vi.fn();

    await run({
      onError,
      provider: fakeProvider(() => failingStream(failure)),
    });

    expect(onError).toHaveBeenCalledWith(failure);
  });

  it("maps a failing key lookup to unknown", async () => {
    expect(
      await run({
        getApiKey: () => Promise.reject(new Error("storage broke")),
      }),
    ).toEqual([{ type: "error", code: "unknown" }]);
  });

  it("does not throw when the provider throws synchronously", async () => {
    const messages = await run({
      provider: fakeProvider(() => {
        throw new Error("sync failure");
      }),
    });

    expect(messages.at(-1)).toEqual({ type: "error", code: "unknown" });
  });
});

describe("runAnswer abort", () => {
  it("emits nothing after the signal aborts mid-stream, not even an error", async () => {
    const controller = new AbortController();
    const onError = vi.fn();
    async function* stream(): AsyncGenerator<AnswerChunk> {
      await Promise.resolve();
      yield ANSWER;
      controller.abort();
      await Promise.resolve();
      yield { type: "answer", text: "Late.", sources: [] };
    }

    const messages = await run(
      { onError, provider: fakeProvider(() => stream()) },
      request(),
      controller.signal,
    );

    expect(messages.map((message) => message.type)).toEqual([
      "sources",
      "answerChunk",
    ]);
    expect(onError).not.toHaveBeenCalled();
  });

  it("stays silent when the provider rejects with an AbortError after abort", async () => {
    const controller = new AbortController();
    const onError = vi.fn();
    const abortError = new DOMException("Aborted", "AbortError");

    const messages = await run(
      {
        onError,
        provider: fakeProvider(() => {
          controller.abort();
          return failingStream(abortError);
        }),
      },
      request(),
      controller.signal,
    );

    expect(messages.map((message) => message.type)).toEqual(["sources"]);
    expect(onError).not.toHaveBeenCalled();
  });

  it("stays silent for an AbortError even if the signal state is unknown", async () => {
    const onError = vi.fn();

    const messages = await run({
      onError,
      provider: fakeProvider(() =>
        failingStream(new DOMException("Aborted", "AbortError")),
      ),
    });

    expect(messages.at(-1)?.type).not.toBe("error");
    expect(onError).not.toHaveBeenCalled();
  });

  it("emits nothing at all when already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const answer = vi.fn(() => fromArray([ANSWER]));

    const messages = await run(
      { provider: fakeProvider(answer) },
      request(),
      controller.signal,
    );

    expect(messages).toEqual([]);
  });
});
