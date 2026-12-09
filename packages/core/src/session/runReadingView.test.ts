import { describe, expect, it, vi } from "vitest";
import { MAX_INPUT_CHARS } from "../constants";
import { AIProviderError } from "../ai/errors";
import type { ReadingViewChunk } from "../ai/schemas/readingViewChunk";
import type {
  AIProvider,
  GenerationOptions,
  ReadingViewInput,
} from "../ai/types";
import type { BackgroundToPanelMessage } from "../messaging/messages";
import { fromArray } from "../test/helpers";
import type { CachedSummary } from "../cache/summaryCache";
import {
  type ReadingViewSessionDeps,
  runReadingView,
  type SummaryStore,
} from "./runReadingView";

const okExtraction = (text = "Article text.") => ({
  status: "ok",
  article: { title: "Title", text, wordCount: 2, lang: "en" },
});

const EXTRACTED = {
  type: "extracted",
  title: "Title",
  wordCount: 2,
  truncated: false,
  sentStart: 0,
  sentChars: "Article text.".length,
  text: "Article text.",
  lang: "en",
} as const;

function fakeProvider(
  generate: (
    input: ReadingViewInput,
    options: GenerationOptions,
  ) => AsyncIterable<ReadingViewChunk>,
): AIProvider {
  return {
    id: "nvidia",
    validateKey: () => Promise.resolve({ ok: true }),
    listModels: () => Promise.resolve({ ok: true, models: [] }),
    generateReadingView: generate,
    answerQuestion: () => fromArray([]),
  };
}

function run(
  overrides: Partial<ReadingViewSessionDeps> = {},
  signal = new AbortController().signal,
) {
  const messages: BackgroundToPanelMessage[] = [];
  const deps: ReadingViewSessionDeps = {
    extract: () => Promise.resolve(okExtraction()),
    getApiKey: () => Promise.resolve("key"),
    provider: fakeProvider(() => fromArray([{ type: "tldr", text: "Point" }])),
    emit: (message) => messages.push(message),
    ...overrides,
  };
  return runReadingView(
    { tabId: 7, locale: "tr", readingLevel: "standard" },
    deps,
    signal,
  ).then(() => messages);
}

function memoryStore(saved?: CachedSummary): SummaryStore & {
  saves: ReadingViewChunk[][];
} {
  const saves: ReadingViewChunk[][] = [];
  return {
    saves,
    get: () => Promise.resolve(saved),
    save: (_key, chunks) => {
      saves.push(chunks);
      return Promise.resolve();
    },
  };
}

const SCOPE = { providerId: "nvidia", model: "m" };

describe("runReadingView with saved summaries", () => {
  it("serves a saved summary without a key or an AI call", async () => {
    const generate = vi.fn();
    const saved: CachedSummary = {
      promptVersion: "v3",
      savedAt: 123,
      lastUsedAt: 123,
      chunks: [{ type: "tldr", text: "Saved gist" }],
      checkedActionItems: [1],
    };

    const messages = await run({
      cache: memoryStore(saved),
      cacheScope: SCOPE,
      getApiKey: () => Promise.resolve(undefined),
      provider: fakeProvider(generate),
    });

    expect(messages.slice(1)).toEqual([
      { type: "cached", savedAt: 123, checkedActionItems: [1] },
      { type: "chunk", chunk: { type: "tldr", text: "Saved gist" } },
      {
        type: "done",
        cacheKey: expect.stringMatching(/^[0-9a-f]{64}$/) as unknown,
      },
    ]);
    expect(generate).not.toHaveBeenCalled();
  });

  it("saves a complete new summary and reports its key", async () => {
    const store = memoryStore();

    const messages = await run({ cache: store, cacheScope: SCOPE });

    expect(store.saves).toEqual([[{ type: "tldr", text: "Point" }]]);
    expect(messages.at(-1)).toMatchObject({ type: "done" });
    expect(messages.at(-1)).toHaveProperty("cacheKey");
  });

  it('skips the saved summary on "summarize again"', async () => {
    const store = memoryStore({
      promptVersion: "v3",
      savedAt: 1,
      lastUsedAt: 1,
      chunks: [{ type: "tldr", text: "Old" }],
      checkedActionItems: [],
    });
    const deps: ReadingViewSessionDeps = {
      extract: () => Promise.resolve(okExtraction()),
      getApiKey: () => Promise.resolve("key"),
      provider: fakeProvider(() => fromArray([{ type: "tldr", text: "New" }])),
      cache: store,
      cacheScope: SCOPE,
      emit: () => undefined,
    };

    await runReadingView(
      { tabId: 1, locale: "en", readingLevel: "standard", bypassCache: true },
      deps,
      new AbortController().signal,
    );

    expect(store.saves).toEqual([[{ type: "tldr", text: "New" }]]);
  });

  it("still finishes when saving fails", async () => {
    const onError = vi.fn();
    const messages = await run({
      cache: {
        get: () => Promise.resolve(undefined),
        save: () => Promise.reject(new Error("quota")),
      },
      cacheScope: SCOPE,
      onError,
    });

    expect(messages.at(-1)).toEqual({ type: "done" });
    expect(onError).toHaveBeenCalled();
  });
});

describe("runReadingView continuing a long article", () => {
  const article = "First part.\n\nSecond part.\n\nThird part.";

  it("sends the next part, starting where the previous one stopped", async () => {
    let received: ReadingViewInput | undefined;
    const messages: BackgroundToPanelMessage[] = [];
    const deps: ReadingViewSessionDeps = {
      extract: () => Promise.resolve(okExtraction(article)),
      getApiKey: () => Promise.resolve("key"),
      provider: fakeProvider((input) => {
        received = input;
        return fromArray([{ type: "tldr", text: "Part" }]);
      }),
      emit: (message) => messages.push(message),
      maxInputChars: 14,
    };

    await runReadingView(
      {
        tabId: 1,
        locale: "en",
        readingLevel: "standard",
        startChar: "First part.".length,
      },
      deps,
      new AbortController().signal,
    );

    expect(received?.text).toBe("Second part.");
    expect(received?.continuation?.startPercent).toBeGreaterThan(0);
    expect(messages[0]).toMatchObject({
      type: "extracted",
      sentStart: "First part.\n\n".length,
      sentChars: "Second part.".length,
      truncated: true,
    });
  });

  it("does not mark the first part as a continuation", async () => {
    let received: ReadingViewInput | undefined;
    await run({
      provider: fakeProvider((input) => {
        received = input;
        return fromArray([]);
      }),
    });

    expect(received?.continuation).toBeUndefined();
  });
});

describe("runReadingView", () => {
  it("emits extracted, chunks and done in order", async () => {
    expect(await run()).toEqual([
      EXTRACTED,
      { type: "chunk", chunk: { type: "tldr", text: "Point" } },
      { type: "done" },
    ]);
  });

  it("shows the local reading view without a key, then asks for one", async () => {
    const generate = vi.fn();

    expect(
      await run({
        getApiKey: () => Promise.resolve(undefined),
        provider: fakeProvider(generate),
      }),
    ).toEqual([EXTRACTED, { type: "error", code: "no_key" }]);
    expect(generate).not.toHaveBeenCalled();
  });

  it("asks for a model when the provider has no default and none was chosen", async () => {
    const generate = vi.fn();

    expect(
      await run({ modelRequired: true, provider: fakeProvider(generate) }),
    ).toEqual([EXTRACTED, { type: "error", code: "no_model" }]);
    expect(generate).not.toHaveBeenCalled();
  });

  it("reports page_unsupported when the page cannot be scripted", async () => {
    expect(
      await run({
        extract: () => Promise.reject(new Error("Cannot access chrome://")),
      }),
    ).toEqual([{ type: "error", code: "page_unsupported" }]);
  });

  it("reports page_unsupported when the content script returns garbage", async () => {
    expect(await run({ extract: () => Promise.resolve(undefined) })).toEqual([
      { type: "error", code: "page_unsupported" },
    ]);
  });

  it("refuses extension pages such as FocusRead's own reader page", async () => {
    const generate = vi.fn();
    expect(
      await run({
        extract: () => Promise.resolve({ status: "extension_page" }),
        provider: fakeProvider(generate),
      }),
    ).toEqual([{ type: "error", code: "extension_page" }]);
    expect(generate).not.toHaveBeenCalled();
  });

  it("reports no_content", async () => {
    expect(
      await run({ extract: () => Promise.resolve({ status: "no_content" }) }),
    ).toEqual([{ type: "error", code: "no_content" }]);
  });

  it("truncates only the AI input; the reading view gets the full text", async () => {
    let sentLength = 0;
    const provider = fakeProvider((input) => {
      sentLength = input.text.length;
      return fromArray([]);
    });

    const messages = await run({
      extract: () =>
        Promise.resolve(okExtraction("x".repeat(MAX_INPUT_CHARS + 500))),
      provider,
    });

    expect(sentLength).toBeLessThanOrEqual(MAX_INPUT_CHARS);
    expect(messages[0]).toMatchObject({ type: "extracted", truncated: true });
    expect(messages[0]).toHaveProperty(
      "text",
      "x".repeat(MAX_INPUT_CHARS + 500),
    );
  });

  it("forwards provider errors with their retry delay", async () => {
    const provider = fakeProvider(() => ({
      [Symbol.asyncIterator]: () => ({
        next: () =>
          Promise.reject(
            new AIProviderError("rate_limited", { retryAfterMs: 5_000 }),
          ),
      }),
    }));

    expect((await run({ provider })).at(-1)).toEqual({
      type: "error",
      code: "rate_limited",
      retryAfterMs: 5_000,
    });
  });

  it("reports failures to the diagnostics hook", async () => {
    const failure = new AIProviderError("timeout");
    const onError = vi.fn();
    const provider = fakeProvider(() => ({
      [Symbol.asyncIterator]: () => ({ next: () => Promise.reject(failure) }),
    }));

    await run({ provider, onError });

    expect(onError).toHaveBeenCalledWith(failure);
  });

  it("maps unexpected errors to unknown", async () => {
    expect(
      await run({
        getApiKey: () => Promise.reject(new Error("storage broke")),
      }),
    ).toEqual([EXTRACTED, { type: "error", code: "unknown" }]);
  });

  it("passes the requested reading level to the provider", async () => {
    let level: string | undefined;
    const provider = fakeProvider((input) => {
      level = input.readingLevel;
      return fromArray([]);
    });
    const deps: ReadingViewSessionDeps = {
      extract: () => Promise.resolve(okExtraction()),
      getApiKey: () => Promise.resolve("key"),
      provider,
      emit: () => undefined,
    };

    await runReadingView(
      { tabId: 1, locale: "en", readingLevel: "simple" },
      deps,
      new AbortController().signal,
    );

    expect(level).toBe("simple");
  });

  it("asks the provider to write in the requested UI language", async () => {
    let outputLocale: string | undefined;
    const provider = fakeProvider((input) => {
      outputLocale = input.outputLocale;
      return fromArray([]);
    });

    await run({ provider });

    expect(outputLocale).toBe("tr");
  });

  it("passes the abort signal to the provider and emits nothing after abort", async () => {
    const controller = new AbortController();
    let receivedSignal: AbortSignal | undefined;
    const provider = fakeProvider((_input, options) => {
      receivedSignal = options.signal;
      controller.abort();
      return fromArray([{ type: "tldr", text: "Late" }]);
    });

    const messages = await run({ provider }, controller.signal);

    expect(receivedSignal).toBe(controller.signal);
    expect(messages).toEqual([EXTRACTED]);
  });
});
