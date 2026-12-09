import { ANTHROPIC_DEFAULT_MODEL } from "./catalog";
import { describe, expect, it, vi } from "vitest";
import { AIProviderError } from "../errors";
import {
  collect,
  streamingResponse,
  requestJson,
  requestUrl,
} from "../../test/helpers";
import type { AnswerInput, ReadingViewInput } from "../types";
import { createAnthropicProvider } from "./anthropic";

const input: ReadingViewInput = {
  title: "Title",
  text: "Article body.",
  lang: "en",
  outputLocale: "tr",
  readingLevel: "standard",
};

function sse(events: Record<string, unknown>[]): string[] {
  return events.map(
    (event) =>
      `event: ${String(event.type)}\ndata: ${JSON.stringify(event)}\n\n`,
  );
}

function messageStream(
  deltas: string[],
  stopReason: "end_turn" | "refusal" = "end_turn",
) {
  return sse([
    {
      type: "message_start",
      message: {
        id: "msg_1",
        type: "message",
        role: "assistant",
        model: ANTHROPIC_DEFAULT_MODEL,
        content: [],
        stop_reason: null,
        usage: { input_tokens: 10, output_tokens: 0 },
      },
    },
    {
      type: "content_block_start",
      index: 0,
      content_block: { type: "text", text: "" },
    },
    ...deltas.map((text) => ({
      type: "content_block_delta",
      index: 0,
      delta: { type: "text_delta", text },
    })),
    { type: "content_block_stop", index: 0 },
    {
      type: "message_delta",
      delta: { stop_reason: stopReason },
      usage: { output_tokens: 5 },
    },
    { type: "message_stop" },
  ]);
}

const tldr = (text: string) => `${JSON.stringify({ type: "tldr", text })}\n`;

function jsonError(status: number, message: string, headers = {}) {
  return new Response(
    JSON.stringify({
      type: "error",
      error: { type: "error", message },
    }),
    { status, headers: { "content-type": "application/json", ...headers } },
  );
}

function setup(respond: (url: string, init?: RequestInit) => Response) {
  const fetch = vi.fn((url: string | URL | Request, init?: RequestInit) =>
    Promise.resolve(respond(requestUrl(url), init)),
  );
  return { fetch, provider: createAnthropicProvider({ fetch }) };
}

function requestHeaders(init: RequestInit | undefined): Headers {
  return new Headers(init?.headers);
}

async function generationError(provider: ReturnType<typeof setup>["provider"]) {
  try {
    await collect(provider.generateReadingView(input, { apiKey: "sk-ant" }));
  } catch (error) {
    return error;
  }
  throw new Error("expected generation to fail");
}

describe("Anthropic provider", () => {
  it("streams text deltas into reading view chunks", async () => {
    const { provider } = setup(() =>
      streamingResponse(messageStream(['{"type":"tldr","te', 'xt":"Özet"}'])),
    );

    expect(
      await collect(provider.generateReadingView(input, { apiKey: "sk-ant" })),
    ).toEqual([{ type: "tldr", text: "Özet" }]);
  });

  it("sends browser-access, key and fallback settings for the default model", async () => {
    const { fetch, provider } = setup(() =>
      streamingResponse(messageStream([tldr("Ok")])),
    );

    await collect(provider.generateReadingView(input, { apiKey: "sk-ant" }));

    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(requestUrl(url)).toContain("api.anthropic.com/v1/messages");
    const headers = requestHeaders(init);
    expect(headers.get("authorization")).toBe("Bearer sk-ant");
    expect(headers.get("anthropic-dangerous-direct-browser-access")).toBe(
      "true",
    );
    expect(headers.get("anthropic-beta")).toContain(
      "server-side-fallback-2026-07-01",
    );
    const body: unknown = requestJson(init);
    expect(body).toMatchObject({
      model: ANTHROPIC_DEFAULT_MODEL,
      stream: true,
      fallbacks: "default",
      output_config: { effort: "low" },
    });
  });

  it("does not request server fallbacks for models that lack them", async () => {
    const { fetch, provider } = setup(() =>
      streamingResponse(messageStream([tldr("Ok")])),
    );

    await collect(
      provider.generateReadingView(input, {
        apiKey: "sk-ant",
        model: "claude-haiku-5-5",
      }),
    );

    const body: unknown = requestJson(fetch.mock.calls[0]?.[1]);
    expect(body).not.toHaveProperty("fallbacks");
  });

  it("reports a refusal after the whole fallback chain declined", async () => {
    const { provider } = setup(() =>
      streamingResponse(messageStream([], "refusal")),
    );

    expect(await generationError(provider)).toMatchObject({ code: "refused" });
  });

  it.each([
    [401, "invalid x-api-key", "invalid_key"],
    [404, "model: not found", "model_unavailable"],
    [
      400,
      "prompt is too long: 300000 tokens > 200000 maximum",
      "input_too_long",
    ],
    [400, "Your credit balance is too low", "quota_exceeded"],
    [529, "Overloaded", "rate_limited"],
  ])("maps HTTP %i (%s) to %s", async (status, message, code) => {
    const { provider } = setup(() => jsonError(status, message));

    const error = await generationError(provider);
    expect(error).toBeInstanceOf(AIProviderError);
    expect(error).toMatchObject({ code });
  });

  it("maps 429 to rate_limited with the retry delay", async () => {
    const { provider } = setup(() =>
      jsonError(429, "rate limited", { "retry-after": "9" }),
    );

    expect(await generationError(provider)).toMatchObject({
      code: "rate_limited",
      retryAfterMs: 9_000,
    });
  });

  it("validates a key by listing models, without spending tokens", async () => {
    const { fetch, provider } = setup(
      () =>
        new Response(
          JSON.stringify({
            data: [{ id: "claude-opus-5-5", type: "model" }],
            has_more: false,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
    );

    expect(await provider.validateKey("sk-ant")).toEqual({ ok: true });
    expect(requestUrl(fetch.mock.calls[0]?.[0])).toContain("/v1/models");
  });

  it("lists models sorted and de-duplicated", async () => {
    const { provider } = setup(
      () =>
        new Response(
          JSON.stringify({
            data: [
              {
                id: "claude-sonnet-5-5",
                type: "model",
                max_input_tokens: 1_000_000,
              },
              { id: "claude-haiku-5-5", type: "model", max_input_tokens: null },
            ],
            has_more: false,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
    );

    expect(await provider.listModels("sk-ant")).toEqual({
      ok: true,
      models: [
        { id: "claude-haiku-5-5" },
        { id: "claude-sonnet-5-5", contextTokens: 1_000_000 },
      ],
    });
  });

  it("reports a rejected key from the model list", async () => {
    const { provider } = setup(() => jsonError(401, "invalid x-api-key"));

    expect(await provider.validateKey("bad")).toEqual({
      ok: false,
      code: "invalid_key",
    });
  });
});

describe("Anthropic provider answerQuestion", () => {
  const question: AnswerInput = {
    title: "Title",
    question: "Kayıt ne zaman?",
    passages: [
      { id: 1, text: "Kayıt Cuma günü başlar." },
      { id: 3, text: "Geç başvurular kabul edilmez." },
    ],
    lang: "tr",
    outputLocale: "tr",
    readingLevel: "standard",
    partial: false,
  };

  it("streams answer lines and sends the passages with the question", async () => {
    const { fetch, provider } = setup(() =>
      streamingResponse(
        messageStream([
          '{"type":"answer","text":"Cuma.","sou',
          'rces":[1,7]}\n{"type":"answer","text":"Geç olmaz.","sources":[3]}',
        ]),
      ),
    );

    expect(
      await collect(provider.answerQuestion(question, { apiKey: "sk-ant" })),
    ).toEqual([
      { type: "answer", text: "Cuma.", sources: [1] },
      { type: "answer", text: "Geç olmaz.", sources: [3] },
    ]);

    const [, init] = fetch.mock.calls[0] ?? [];
    const body: unknown = requestJson(init);
    expect(body).toMatchObject({
      model: ANTHROPIC_DEFAULT_MODEL,
      stream: true,
    });
    const sent = JSON.stringify(body);
    expect(sent).toContain('<passage id=\\"3\\">');
    expect(sent).toContain("Kayıt ne zaman?");
    expect(sent).toContain("Write ALL text in Turkish");
  });

  it("maps a rate limit to rate_limited", async () => {
    const { provider } = setup(() =>
      jsonError(429, "slow down", { "retry-after": "4" }),
    );

    await expect(
      collect(provider.answerQuestion(question, { apiKey: "sk-ant" })),
    ).rejects.toMatchObject({ code: "rate_limited", retryAfterMs: 4_000 });
  });
});
