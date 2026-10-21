import { describe, expect, it, vi } from "vitest";
import {
  collect,
  openAIStream,
  requestJson,
  requestUrl,
  streamingResponse,
} from "../../test/helpers";
import type { ReadingViewInput } from "../types";
import {
  createOpenAIProvider,
  isOpenAIChatModel,
  OPENAI_BASE_URL,
} from "./openai";

const input: ReadingViewInput = {
  title: "T",
  text: "Body.",
  lang: "en",
  outputLocale: "en",
  readingLevel: "standard",
};

function setup(respond: () => Response) {
  const fetch = vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(respond()),
  );
  return { fetch, provider: createOpenAIProvider({ fetch }) };
}

describe("OpenAI provider", () => {
  it("uses max_completion_tokens and no temperature, as newer models require", async () => {
    const { fetch, provider } = setup(() =>
      streamingResponse(openAIStream(['{"type":"tldr","text":"Ok"}\n'])),
    );

    await collect(
      provider.generateReadingView(input, {
        apiKey: "sk-test",
        model: "chosen-model",
      }),
    );

    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(requestUrl(url)).toBe(`${OPENAI_BASE_URL}/chat/completions`);
    const body = requestJson(init);
    expect(body).toMatchObject({ model: "chosen-model" });
    expect(body).toHaveProperty("max_completion_tokens");
    expect(body).not.toHaveProperty("max_tokens");
    expect(body).not.toHaveProperty("temperature");
  });

  it("fails with model_unavailable when no model was chosen", async () => {
    const { fetch, provider } = setup(() => streamingResponse([]));

    await expect(
      collect(provider.generateReadingView(input, { apiKey: "sk-test" })),
    ).rejects.toMatchObject({ code: "model_unavailable" });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("lists only chat models", async () => {
    const { provider } = setup(
      () =>
        new Response(
          JSON.stringify({
            data: [
              { id: "chat-b" },
              { id: "text-embedding-3-small" },
              { id: "whisper-1" },
              { id: "chat-a" },
            ],
          }),
          { status: 200 },
        ),
    );

    expect(await provider.listModels("sk-test")).toEqual({
      ok: true,
      models: [{ id: "chat-a" }, { id: "chat-b" }],
    });
  });

  it("validates a key through the model list, without a completion", async () => {
    const { fetch, provider } = setup(
      () => new Response(JSON.stringify({ data: [] }), { status: 200 }),
    );

    expect(await provider.validateKey("sk-test")).toEqual({ ok: true });
    expect(requestUrl(fetch.mock.calls[0]?.[0])).toBe(
      `${OPENAI_BASE_URL}/models`,
    );
  });

  it.each([
    ["text-embedding-3-large", false],
    ["tts-1", false],
    ["omni-moderation-latest", false],
    ["some-chat-model", true],
  ])("classifies %s as chat=%s", (id, chat) => {
    expect(isOpenAIChatModel(id)).toBe(chat);
  });
});
