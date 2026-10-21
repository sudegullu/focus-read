import { GROQ_DEFAULT_MODEL } from "./catalog";
import { describe, expect, it, vi } from "vitest";
import {
  collect,
  openAIStream,
  streamingResponse,
  requestJson,
} from "../../test/helpers";
import { createGroqProvider, GROQ_BASE_URL } from "./groq";

describe("Groq provider", () => {
  it("streams from Groq's OpenAI-compatible endpoint with its default model", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(() =>
      Promise.resolve(
        streamingResponse(openAIStream(['{"type":"tldr","text":"Hızlı"}\n'])),
      ),
    );
    const provider = createGroqProvider({ fetch });

    const chunks = await collect(
      provider.generateReadingView(
        {
          title: "T",
          text: "Body.",
          lang: "en",
          outputLocale: "tr",
          readingLevel: "standard",
        },
        { apiKey: "gsk_test" },
      ),
    );

    expect(chunks).toEqual([{ type: "tldr", text: "Hızlı" }]);
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url).toBe(`${GROQ_BASE_URL}/chat/completions`);
    const body: unknown = requestJson(init);
    expect(body).toMatchObject({ model: GROQ_DEFAULT_MODEL });
    expect(body).not.toHaveProperty("chat_template_kwargs");
  });
});
