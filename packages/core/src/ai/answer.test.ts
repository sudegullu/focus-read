import { describe, expect, it, vi } from "vitest";
import { QA_MAX_ANSWER_LINES, QA_OUTPUT_TOKENS } from "../constants";
import { collect, fromArray } from "../test/helpers";
import { streamAnswer } from "./answer";
import { AIProviderError } from "./errors";
import type { TextStreamer } from "./readingView";
import type { AnswerInput, GenerationOptions } from "./types";

const input: AnswerInput = {
  title: "T",
  question: "What now?",
  passages: [
    { id: 1, text: "One." },
    { id: 2, text: "Two." },
    { id: 5, text: "Five." },
  ],
  lang: "en",
  outputLocale: "en",
  readingLevel: "standard",
  partial: true,
};

const answer = (text: string, sources?: unknown) =>
  `${JSON.stringify({ type: "answer", text, ...(sources !== undefined && { sources }) })}\n`;
const NOT_FOUND = `${JSON.stringify({ type: "notFound" })}\n`;

/** A streamer that returns the same deltas on every call. */
function streamerOf(...deltas: string[]): TextStreamer {
  return () => fromArray(deltas);
}

/** Splits text into pieces of `size` characters, so objects are cut at odd places. */
function slices(text: string, size: number): string[] {
  const pieces: string[] = [];
  for (let i = 0; i < text.length; i += size)
    pieces.push(text.slice(i, i + size));
  return pieces;
}

function run(
  streamText: TextStreamer,
  options: GenerationOptions = { apiKey: "k" },
) {
  return collect(streamAnswer(streamText, input, options));
}

describe("streamAnswer", () => {
  it("streams answer lines whatever the chunk boundaries", async () => {
    const text = answer("Pay the fee.", [1]) + answer("Then wait.", [2, 5]);

    for (const size of [1, 3, 7, 11, 1000]) {
      expect(await run(streamerOf(...slices(text, size)))).toEqual([
        { type: "answer", text: "Pay the fee.", sources: [1] },
        { type: "answer", text: "Then wait.", sources: [2, 5] },
      ]);
    }
  });

  it("drops source ids that were not sent and removes repeats, keeping order", async () => {
    const chunks = await run(
      streamerOf(answer("A.", [5, 99, 1, 5]), answer("B.", [42]), answer("C.")),
    );

    expect(chunks).toEqual([
      { type: "answer", text: "A.", sources: [5, 1] },
      { type: "answer", text: "B.", sources: [] },
      { type: "answer", text: "C.", sources: [] },
    ]);
  });

  it("keeps at most QA_MAX_ANSWER_LINES lines", async () => {
    const lines = Array.from({ length: QA_MAX_ANSWER_LINES + 3 }, (_, i) =>
      answer(`Line ${String(i)}.`, [1]),
    );

    const chunks = await run(streamerOf(...lines));

    expect(chunks).toHaveLength(QA_MAX_ANSWER_LINES);
    expect(chunks.at(-1)).toMatchObject({
      text: `Line ${String(QA_MAX_ANSWER_LINES - 1)}.`,
    });
  });

  it("yields notFound and stops when it comes first", async () => {
    const chunks = await run(
      streamerOf(NOT_FOUND, answer("Late line.", [1]), NOT_FOUND),
    );

    expect(chunks).toEqual([{ type: "notFound" }]);
  });

  it("ignores notFound that comes after answer lines", async () => {
    const chunks = await run(
      streamerOf(answer("Real answer.", [2]), NOT_FOUND, answer("More.", [1])),
    );

    expect(chunks).toEqual([
      { type: "answer", text: "Real answer.", sources: [2] },
      { type: "answer", text: "More.", sources: [1] },
    ]);
  });

  it("skips malformed and invalid lines but keeps the valid ones", async () => {
    const chunks = await run(
      streamerOf(
        'Sure! Here you go:\n{"type":"answer","text":"Broken",}\n',
        answer("Zero source.", [0]),
        answer("Fine.", [1]),
      ),
    );

    expect(chunks).toEqual([{ type: "answer", text: "Fine.", sources: [1] }]);
  });

  it("retries once when the first attempt yields nothing usable", async () => {
    const streamer = vi
      .fn<TextStreamer>()
      .mockReturnValueOnce(fromArray(["I cannot help with that."]))
      .mockReturnValueOnce(fromArray([answer("Second try.", [1])]));

    expect(await run(streamer)).toEqual([
      { type: "answer", text: "Second try.", sources: [1] },
    ]);
    expect(streamer).toHaveBeenCalledTimes(2);
  });

  it("fails with invalid_output after the retry also yields nothing", async () => {
    const streamer = vi.fn<TextStreamer>(() =>
      fromArray(["garbage", "{nope}"]),
    );

    await expect(run(streamer)).rejects.toMatchObject({
      name: "AIProviderError",
      code: "invalid_output",
    });
    expect(streamer).toHaveBeenCalledTimes(2);
  });

  it("does not retry once something was yielded", async () => {
    const streamer = vi.fn<TextStreamer>(() =>
      fromArray([answer("Only line.", [1]), "trailing garbage"]),
    );

    expect(await run(streamer)).toHaveLength(1);
    expect(streamer).toHaveBeenCalledTimes(1);
  });

  it("does not retry after notFound", async () => {
    const streamer = vi.fn<TextStreamer>(() => fromArray([NOT_FOUND]));

    expect(await run(streamer)).toEqual([{ type: "notFound" }]);
    expect(streamer).toHaveBeenCalledTimes(1);
  });

  it("limits the output tokens and keeps the caller's options", async () => {
    const streamer = vi.fn<TextStreamer>(() => fromArray([answer("A.", [1])]));
    const controller = new AbortController();

    await run(streamer, {
      apiKey: "key",
      model: "m",
      maxOutputTokens: 99_999,
      signal: controller.signal,
    });

    const [messages, options] = streamer.mock.calls[0] ?? [];
    expect(options).toEqual({
      apiKey: "key",
      model: "m",
      maxOutputTokens: QA_OUTPUT_TOKENS,
      signal: controller.signal,
    });
    expect(options?.signal).toBe(controller.signal);
    expect(messages?.map((message) => message.role)).toEqual([
      "system",
      "user",
    ]);
    expect(messages?.[1]?.content).toContain('<passage id="5">');
  });

  it("passes provider errors through without retrying", async () => {
    const streamer = vi.fn<TextStreamer>(
      // eslint-disable-next-line require-yield -- throws before yielding, like a failed request
      async function* () {
        await Promise.resolve();
        throw new AIProviderError("rate_limited", { retryAfterMs: 5_000 });
      },
    );

    await expect(run(streamer)).rejects.toMatchObject({
      code: "rate_limited",
      retryAfterMs: 5_000,
    });
    expect(streamer).toHaveBeenCalledTimes(1);
  });
});
