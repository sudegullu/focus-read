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
          { title: "T", text: "Body.", lang: "en", outputLocale: "en" },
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
