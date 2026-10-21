import { describe, expect, it, vi } from "vitest";
import {
  collect,
  openAIStream,
  requestJson,
  requestUrl,
  streamingResponse,
} from "../../test/helpers";
import { OPENROUTER_DEFAULT_MODEL } from "./catalog";
import { createOpenRouterProvider, OPENROUTER_BASE_URL } from "./openrouter";

function setup(respond: () => Response) {
  const fetch = vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(respond()),
  );
  return { fetch, provider: createOpenRouterProvider({ fetch }) };
}

describe("OpenRouter provider", () => {
  it("streams with the free default model", async () => {
    const { fetch, provider } = setup(() =>
      streamingResponse(openAIStream(['{"type":"tldr","text":"Ok"}\n'])),
    );

    expect(
      await collect(
        provider.generateReadingView(
          {
            title: "T",
            text: "Body.",
            lang: "en",
            outputLocale: "en",
            readingLevel: "standard",
          },
          { apiKey: "sk-or-test" },
        ),
      ),
    ).toEqual([{ type: "tldr", text: "Ok" }]);
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(requestUrl(url)).toBe(`${OPENROUTER_BASE_URL}/chat/completions`);
    expect(requestJson(init)).toMatchObject({
      model: OPENROUTER_DEFAULT_MODEL,
    });
  });

  it("asks to switch reasoning off", async () => {
    const { fetch, provider } = setup(() =>
      streamingResponse(openAIStream(['{"type":"tldr","text":"Ok"}\n'])),
    );

    await collect(
      provider.generateReadingView(
        {
          title: "T",
          text: "Body.",
          lang: "en",
          outputLocale: "en",
          readingLevel: "standard",
        },
        { apiKey: "sk-or-test" },
      ),
    );

    expect(requestJson(fetch.mock.calls[0]?.[1])).toMatchObject({
      reasoning: { enabled: false },
    });
  });

  it("retries without the reasoning switch when a model rejects it", async () => {
    let calls = 0;
    const { fetch, provider } = setup(() => {
      calls++;
      return calls === 1
        ? new Response('{"error":{"message":"Reasoning is mandatory"}}', {
            status: 400,
          })
        : streamingResponse(openAIStream(['{"type":"tldr","text":"Ok"}\n']));
    });

    expect(
      await collect(
        provider.generateReadingView(
          {
            title: "T",
            text: "Body.",
            lang: "en",
            outputLocale: "en",
            readingLevel: "standard",
          },
          { apiKey: "sk-or-test", model: "mandatory/reasoner:free" },
        ),
      ),
    ).toEqual([{ type: "tldr", text: "Ok" }]);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(requestJson(fetch.mock.calls[1]?.[1])).not.toHaveProperty(
      "reasoning",
    );
  });

  it("does not retry on other errors", async () => {
    const { fetch, provider } = setup(
      () => new Response("{}", { status: 429 }),
    );

    await expect(
      collect(
        provider.generateReadingView(
          {
            title: "T",
            text: "Body.",
            lang: "en",
            outputLocale: "en",
            readingLevel: "standard",
          },
          { apiKey: "sk-or-test" },
        ),
      ),
    ).rejects.toMatchObject({ code: "rate_limited" });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("checks a key via the authenticated key-info endpoint, without a completion", async () => {
    const { fetch, provider } = setup(
      () => new Response(JSON.stringify({ data: {} }), { status: 200 }),
    );

    expect(await provider.validateKey("sk-or-test")).toEqual({ ok: true });
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(requestUrl(url)).toBe(`${OPENROUTER_BASE_URL}/key`);
    expect(new Headers(init?.headers).get("authorization")).toBe(
      "Bearer sk-or-test",
    );
  });

  it("rejects a bad key", async () => {
    const { provider } = setup(() => new Response("{}", { status: 401 }));

    expect(await provider.validateKey("bad")).toEqual({
      ok: false,
      code: "invalid_key",
    });
  });
});
