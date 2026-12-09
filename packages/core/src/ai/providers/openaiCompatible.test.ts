import { NVIDIA_DEFAULT_MODEL } from "./catalog";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AI_FIRST_RESPONSE_TIMEOUT_MS,
  AI_IDLE_TIMEOUT_MS,
  QA_OUTPUT_TOKENS,
} from "../../constants";
import { AIProviderError } from "../errors";
import {
  collect,
  openAIStream,
  streamingResponse,
  requestUrl,
} from "../../test/helpers";
import type { AnswerInput, ReadingViewInput } from "../types";
import { createNvidiaProvider, NVIDIA_BASE_URL } from "./nvidia";

const input: ReadingViewInput = {
  title: "Title",
  text: "Article body.",
  lang: "en",
  outputLocale: "en",
  readingLevel: "standard",
};
const tldr = (text: string) => `${JSON.stringify({ type: "tldr", text })}\n`;
const section = (title: string, keyPoints: string[] = []) =>
  `${JSON.stringify({ type: "section", title, summary: `${title} summary.`, keyPoints })}\n`;

function setup(
  handler: (init: RequestInit | undefined) => Response | Promise<Response>,
) {
  const fetch = vi.fn((_url: string | URL | Request, init?: RequestInit) =>
    Promise.resolve(handler(init)),
  );
  const provider = createNvidiaProvider({ fetch });
  return { fetch, provider };
}

function requestBody(init: RequestInit | undefined): string {
  return typeof init?.body === "string" ? init.body : "";
}

function errorResponse(
  status: number,
  body = "",
  headers: Record<string, string> = {},
) {
  return new Response(body, { status, headers });
}

async function generationError(provider: ReturnType<typeof setup>["provider"]) {
  try {
    await collect(provider.generateReadingView(input, { apiKey: "key" }));
  } catch (error) {
    return error;
  }
  throw new Error("expected generation to fail");
}

afterEach(() => {
  vi.useRealTimers();
});

describe("NVIDIA provider (OpenAI-compatible)", () => {
  it("sends an authenticated streaming request to the NVIDIA endpoint", async () => {
    const { fetch, provider } = setup((init) =>
      streamingResponse(openAIStream([tldr("Point")]), {
        signal: init?.signal ?? null,
      }),
    );

    await collect(
      provider.generateReadingView(input, { apiKey: "nvapi-test" }),
    );

    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url).toBe(`${NVIDIA_BASE_URL}/chat/completions`);
    expect(new Headers(init?.headers).get("authorization")).toBe(
      "Bearer nvapi-test",
    );
    const body: unknown = JSON.parse(requestBody(init));
    expect(body).toMatchObject({
      model: NVIDIA_DEFAULT_MODEL,
      stream: true,
      chat_template_kwargs: { enable_thinking: false },
    });
  });

  it("streams TL;DR chunks parsed from deltas split mid-line", async () => {
    const { provider } = setup(() =>
      streamingResponse(
        openAIStream([
          '{"type":"tldr","text":"One"}\n{"type":"tl',
          'dr","text":"Two"}',
        ]),
      ),
    );

    expect(
      await collect(provider.generateReadingView(input, { apiKey: "key" })),
    ).toEqual([
      { type: "tldr", text: "One" },
      { type: "tldr", text: "Two" },
    ]);
  });

  it("caps the TL;DR at three bullets", async () => {
    const { provider } = setup(() =>
      streamingResponse(openAIStream(["a", "b", "c", "d"].map(tldr))),
    );

    const chunks = await collect(
      provider.generateReadingView(input, { apiKey: "key" }),
    );
    expect(chunks).toHaveLength(3);
  });

  it("streams sections after the TL;DR", async () => {
    const { provider } = setup(() =>
      streamingResponse(
        openAIStream([tldr("Gist"), section("Setup", ["Install it"])]),
      ),
    );

    expect(
      await collect(provider.generateReadingView(input, { apiKey: "key" })),
    ).toEqual([
      { type: "tldr", text: "Gist" },
      {
        type: "section",
        title: "Setup",
        summary: "Setup summary.",
        keyPoints: ["Install it"],
      },
    ]);
  });

  it("does not retry once something was shown, even without a TL;DR", async () => {
    const { fetch, provider } = setup(() =>
      streamingResponse(openAIStream([section("Only section")])),
    );

    const chunks = await collect(
      provider.generateReadingView(input, { apiKey: "key" }),
    );

    expect(chunks).toHaveLength(1);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("retries once when the output has no usable TL;DR, then succeeds", async () => {
    let calls = 0;
    const { fetch, provider } = setup(() => {
      calls++;
      return streamingResponse(
        openAIStream(calls === 1 ? ["Sorry, here is prose."] : [tldr("Ok")]),
      );
    });

    expect(
      await collect(provider.generateReadingView(input, { apiKey: "key" })),
    ).toEqual([{ type: "tldr", text: "Ok" }]);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("fails with invalid_output after the retry also produces nothing usable", async () => {
    const { fetch, provider } = setup(() =>
      streamingResponse(openAIStream(["not json"])),
    );

    const error = await generationError(provider);
    expect(error).toBeInstanceOf(AIProviderError);
    expect((error as AIProviderError).code).toBe("invalid_output");
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it.each([
    [401, "", "invalid_key"],
    [403, "", "invalid_key"],
    [402, "", "quota_exceeded"],
    [404, "", "model_unavailable"],
    [410, '{"title":"Gone","status":410}', "model_unavailable"],
    [413, "", "input_too_long"],
    [
      400,
      '{"error":"This model\'s maximum context length is 8192 tokens"}',
      "input_too_long",
    ],
    [429, '{"error":"Insufficient credits"}', "quota_exceeded"],
    [500, "Internal error", "unknown"],
    [503, "Service overloaded", "rate_limited"],
  ])("maps HTTP %i to %s", async (status, body, code) => {
    const { provider } = setup(() => errorResponse(status, body));

    const error = await generationError(provider);
    expect(error).toBeInstanceOf(AIProviderError);
    expect((error as AIProviderError).code).toBe(code);
  });

  it("maps 429 to rate_limited with the Retry-After delay", async () => {
    const { provider } = setup(() =>
      errorResponse(429, "Too Many Requests", { "Retry-After": "7" }),
    );

    const error = await generationError(provider);
    expect(error).toMatchObject({ code: "rate_limited", retryAfterMs: 7_000 });
  });

  it("maps an error event inside the stream", async () => {
    const { provider } = setup(() =>
      streamingResponse([
        `data: ${JSON.stringify({ error: { message: "rate limit hit" } })}\n\n`,
      ]),
    );

    expect(await generationError(provider)).toMatchObject({
      code: "rate_limited",
    });
  });

  it("maps fetch failures to network", async () => {
    const provider = createNvidiaProvider({
      fetch: () => Promise.reject(new TypeError("Failed to fetch")),
    });

    expect(await generationError(provider)).toMatchObject({ code: "network" });
  });

  it("stops and rethrows the abort when the caller aborts mid-stream", async () => {
    const { provider } = setup((init) =>
      streamingResponse(openAIStream([tldr("First")], false), {
        signal: init?.signal ?? null,
        keepOpen: true,
      }),
    );
    const controller = new AbortController();
    const iterator = provider
      .generateReadingView(input, { apiKey: "key", signal: controller.signal })
      [Symbol.asyncIterator]();

    const first = await iterator.next();
    expect(first.value).toEqual({ type: "tldr", text: "First" });

    // The first line is only complete once the next newline or the stream end arrives,
    // so "First" was emitted above because tldr() ends with "\n".
    const pending = iterator.next();
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });

  it("waits longer for the first response, then fails with timeout", async () => {
    vi.useFakeTimers();
    const { provider } = setup((init) =>
      streamingResponse([], { signal: init?.signal ?? null, keepOpen: true }),
    );
    let settled = false;
    const result = generationError(provider).finally(() => {
      settled = true;
    });

    await vi.advanceTimersByTimeAsync(AI_IDLE_TIMEOUT_MS + 1);
    expect(settled).toBe(false);

    await vi.advanceTimersByTimeAsync(AI_FIRST_RESPONSE_TIMEOUT_MS);
    expect(await result).toMatchObject({ code: "timeout" });
  });

  it("fails with timeout when the stream stalls after it started", async () => {
    vi.useFakeTimers();
    const { provider } = setup((init) =>
      streamingResponse(openAIStream([tldr("First")], false), {
        signal: init?.signal ?? null,
        keepOpen: true,
      }),
    );
    const iterator = provider
      .generateReadingView(input, { apiKey: "key" })
      [Symbol.asyncIterator]();
    expect((await iterator.next()).value).toEqual({
      type: "tldr",
      text: "First",
    });

    const pending = iterator.next();
    const assertion = expect(pending).rejects.toMatchObject({
      code: "timeout",
    });
    await vi.advanceTimersByTimeAsync(AI_IDLE_TIMEOUT_MS + 1);
    await assertion;
  });

  describe("listModels", () => {
    it("returns sorted, de-duplicated model ids", async () => {
      const { fetch, provider } = setup(
        () =>
          new Response(
            JSON.stringify({
              data: [
                { id: "b/m", context_length: 128_000 },
                { id: "a/m" },
                { id: "b/m" },
              ],
            }),
            { status: 200 },
          ),
      );

      expect(await provider.listModels("key")).toEqual({
        ok: true,
        models: [{ id: "a/m" }, { id: "b/m", contextTokens: 128_000 }],
      });
      expect(requestUrl(fetch.mock.calls[0]?.[0])).toBe(
        `${NVIDIA_BASE_URL}/models`,
      );
    });

    it("reports provider errors", async () => {
      const { provider } = setup(() => errorResponse(401));

      expect(await provider.listModels("bad")).toEqual({
        ok: false,
        code: "invalid_key",
      });
    });
  });

  describe("validateKey", () => {
    it("accepts a key when the probe request succeeds", async () => {
      const { fetch, provider } = setup(
        () => new Response("{}", { status: 200 }),
      );

      expect(await provider.validateKey("nvapi-test")).toEqual({ ok: true });
      const body: unknown = JSON.parse(requestBody(fetch.mock.calls[0]?.[1]));
      expect(body).toMatchObject({ max_tokens: 1, stream: false });
    });

    it("reports the mapped error code for a rejected key", async () => {
      const { provider } = setup(() => errorResponse(401));

      expect(await provider.validateKey("bad")).toEqual({
        ok: false,
        code: "invalid_key",
      });
    });

    it("includes the retry delay when rate limited", async () => {
      const { provider } = setup(() =>
        errorResponse(429, "", { "Retry-After": "3" }),
      );

      expect(await provider.validateKey("key")).toEqual({
        ok: false,
        code: "rate_limited",
        retryAfterMs: 3_000,
      });
    });
  });
});

describe("NVIDIA provider answerQuestion", () => {
  const question: AnswerInput = {
    title: "Title",
    question: "When is it due?",
    passages: [
      { id: 2, text: "It is due on Friday." },
      { id: 4, text: "Late forms are rejected." },
    ],
    lang: "en",
    outputLocale: "en",
    readingLevel: "standard",
    partial: true,
  };
  const answerLine = (text: string, sources: number[]) =>
    `${JSON.stringify({ type: "answer", text, sources })}\n`;

  it("streams answer lines and sends the passages with the answer token limit", async () => {
    const { fetch, provider } = setup((init) =>
      streamingResponse(
        openAIStream([
          '{"type":"answer","text":"Due Friday.","sou',
          'rces":[2,9]}\n',
          answerLine("Late is rejected.", [4]),
        ]),
        { signal: init?.signal ?? null },
      ),
    );

    const chunks = await collect(
      provider.answerQuestion(question, { apiKey: "nvapi-test" }),
    );

    expect(chunks).toEqual([
      { type: "answer", text: "Due Friday.", sources: [2] },
      { type: "answer", text: "Late is rejected.", sources: [4] },
    ]);
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url).toBe(`${NVIDIA_BASE_URL}/chat/completions`);
    const body: unknown = JSON.parse(requestBody(init));
    expect(body).toMatchObject({ stream: true, max_tokens: QA_OUTPUT_TOKENS });
    expect(requestBody(init)).toContain('<passage id=\\"2\\">');
    expect(requestBody(init)).toContain("When is it due?");
  });

  it("streams a notFound line", async () => {
    const { provider } = setup(() =>
      streamingResponse(openAIStream(['{"type":"notFound"}'])),
    );

    expect(
      await collect(provider.answerQuestion(question, { apiKey: "key" })),
    ).toEqual([{ type: "notFound" }]);
  });

  it("maps a rate limit to rate_limited with the retry delay", async () => {
    const { provider } = setup(() =>
      errorResponse(429, "", { "Retry-After": "7" }),
    );

    await expect(
      collect(provider.answerQuestion(question, { apiKey: "key" })),
    ).rejects.toMatchObject({ code: "rate_limited", retryAfterMs: 7_000 });
  });
});
