import { describe, expect, it, vi } from "vitest";
import { AIProviderError } from "../errors";
import {
  collect,
  requestJson,
  requestUrl,
  streamingResponse,
} from "../../test/helpers";
import type { AnswerInput, ReadingViewInput } from "../types";
import { createGeminiProvider, GEMINI_BASE_URL } from "./gemini";

const input: ReadingViewInput = {
  title: "T",
  text: "Body.",
  lang: "en",
  outputLocale: "tr",
  readingLevel: "standard",
};
const MODEL = "chosen-gemini-model";

function chunk(
  parts: { text: string; thought?: boolean }[],
  finishReason?: string,
) {
  return `data: ${JSON.stringify({
    candidates: [
      {
        content: { role: "model", parts },
        ...(finishReason && { finishReason }),
      },
    ],
  })}\n\n`;
}

function setup(respond: (url: string) => Response) {
  const fetch = vi.fn<typeof globalThis.fetch>((url) =>
    Promise.resolve(respond(requestUrl(url))),
  );
  return { fetch, provider: createGeminiProvider({ fetch }) };
}

async function generationError(provider: ReturnType<typeof setup>["provider"]) {
  try {
    await collect(
      provider.generateReadingView(input, {
        apiKey: "AIza-test",
        model: MODEL,
      }),
    );
  } catch (error) {
    return error;
  }
  throw new Error("expected generation to fail");
}

describe("Gemini provider", () => {
  it("streams visible text and skips thought parts", async () => {
    const { fetch, provider } = setup(() =>
      streamingResponse([
        chunk([{ text: "planning…", thought: true }]),
        chunk([{ text: '{"type":"tldr","te' }]),
        chunk([{ text: 'xt":"Özet"}\n' }], "STOP"),
      ]),
    );

    expect(
      await collect(
        provider.generateReadingView(input, {
          apiKey: "AIza-test",
          model: MODEL,
        }),
      ),
    ).toEqual([{ type: "tldr", text: "Özet" }]);

    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(requestUrl(url)).toBe(
      `${GEMINI_BASE_URL}/models/${MODEL}:streamGenerateContent?alt=sse`,
    );
    expect(new Headers(init?.headers).get("x-goog-api-key")).toBe("AIza-test");
    const body = requestJson(init);
    expect(body).toMatchObject({ contents: [{ role: "user" }] });
    expect(JSON.stringify(body)).toContain("Write ALL text in Turkish");
  });

  it('accepts model ids written as "models/<id>"', async () => {
    const { fetch, provider } = setup(() =>
      streamingResponse([chunk([{ text: '{"type":"tldr","text":"Ok"}' }])]),
    );

    await collect(
      provider.generateReadingView(input, {
        apiKey: "AIza-test",
        model: `models/${MODEL}`,
      }),
    );

    expect(requestUrl(fetch.mock.calls[0]?.[0])).toBe(
      `${GEMINI_BASE_URL}/models/${MODEL}:streamGenerateContent?alt=sse`,
    );
  });

  it("reports blocked output as refused", async () => {
    const { provider } = setup(() =>
      streamingResponse([chunk([{ text: "" }], "SAFETY")]),
    );

    expect(await generationError(provider)).toMatchObject({ code: "refused" });
  });

  it("reports a blocked prompt as refused", async () => {
    const { provider } = setup(() =>
      streamingResponse([
        `data: ${JSON.stringify({ promptFeedback: { blockReason: "OTHER" } })}\n\n`,
      ]),
    );

    expect(await generationError(provider)).toMatchObject({ code: "refused" });
  });

  it.each([
    [
      400,
      '{"error":{"status":"INVALID_ARGUMENT","details":[{"reason":"API_KEY_INVALID"}]}}',
      "invalid_key",
    ],
    [403, '{"error":{"status":"PERMISSION_DENIED"}}', "invalid_key"],
    [404, '{"error":{"status":"NOT_FOUND"}}', "model_unavailable"],
    [
      400,
      '{"error":{"message":"* GenerateContentRequest.model: unexpected model name format","status":"INVALID_ARGUMENT"}}',
      "model_unavailable",
    ],
    [
      429,
      '{"error":{"message":"Quota exceeded for metric: requests per day"}}',
      "quota_exceeded",
    ],
    [500, '{"error":{"status":"INTERNAL"}}', "unknown"],
    [
      503,
      '{"error":{"message":"The model is overloaded. Please try again later.","status":"UNAVAILABLE"}}',
      "rate_limited",
    ],
  ])("maps HTTP %i to %s", async (status, body, code) => {
    const { provider } = setup(() => new Response(body, { status }));

    const error = await generationError(provider);
    expect(error).toBeInstanceOf(AIProviderError);
    expect(error).toMatchObject({ code });
  });

  it("reads Google's retryDelay for per-minute rate limits", async () => {
    const { provider } = setup(
      () =>
        new Response(
          '{"error":{"status":"RESOURCE_EXHAUSTED","details":[{"@type":"type.googleapis.com/google.rpc.RetryInfo","retryDelay":"12s"}]}}',
          { status: 429 },
        ),
    );

    expect(await generationError(provider)).toMatchObject({
      code: "rate_limited",
      retryAfterMs: 12_000,
    });
  });

  it("lists generateContent models across pages, without the models/ prefix", async () => {
    const { fetch, provider } = setup((url) =>
      url.includes("pageToken=next")
        ? new Response(
            JSON.stringify({
              models: [
                {
                  name: "models/a-model",
                  supportedGenerationMethods: ["generateContent"],
                  inputTokenLimit: 1_048_576,
                },
              ],
            }),
          )
        : new Response(
            JSON.stringify({
              models: [
                {
                  name: "models/c-model",
                  supportedGenerationMethods: ["generateContent"],
                },
                {
                  name: "models/embedder",
                  supportedGenerationMethods: ["embedContent"],
                },
              ],
              nextPageToken: "next",
            }),
          ),
    );

    expect(await provider.listModels("AIza-test")).toEqual({
      ok: true,
      models: [{ id: "a-model", contextTokens: 1_048_576 }, { id: "c-model" }],
    });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("fails with model_unavailable when no model was chosen", async () => {
    const { fetch, provider } = setup(() => streamingResponse([]));

    await expect(
      collect(provider.generateReadingView(input, { apiKey: "AIza-test" })),
    ).rejects.toMatchObject({ code: "model_unavailable" });
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("Gemini provider answerQuestion", () => {
  const question: AnswerInput = {
    title: "T",
    question: "What is the deadline?",
    passages: [
      { id: 2, text: "The deadline is Friday." },
      { id: 6, text: "Extensions are not granted." },
    ],
    lang: "en",
    outputLocale: "en",
    readingLevel: "simple",
    partial: true,
  };

  it("streams answer lines, skips thoughts and sends the passages", async () => {
    const { fetch, provider } = setup(() =>
      streamingResponse([
        chunk([{ text: "planning…", thought: true }]),
        chunk([{ text: '{"type":"answer","text":"Friday.","sour' }]),
        chunk([
          { text: 'ces":[2,2,8]}\n{"type":"answer","text":"No extra time.",' },
        ]),
        chunk([{ text: '"sources":[6]}\n' }], "STOP"),
      ]),
    );

    expect(
      await collect(
        provider.answerQuestion(question, {
          apiKey: "AIza-test",
          model: MODEL,
        }),
      ),
    ).toEqual([
      { type: "answer", text: "Friday.", sources: [2] },
      { type: "answer", text: "No extra time.", sources: [6] },
    ]);

    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(requestUrl(url)).toBe(
      `${GEMINI_BASE_URL}/models/${MODEL}:streamGenerateContent?alt=sse`,
    );
    const sent = JSON.stringify(requestJson(init));
    expect(sent).toContain('<passage id=\\"6\\">');
    expect(sent).toContain("What is the deadline?");
  });

  it("fails with model_unavailable when no model was chosen", async () => {
    const { fetch, provider } = setup(() => streamingResponse([]));

    await expect(
      collect(provider.answerQuestion(question, { apiKey: "AIza-test" })),
    ).rejects.toMatchObject({ code: "model_unavailable" });
    expect(fetch).not.toHaveBeenCalled();
  });
});
