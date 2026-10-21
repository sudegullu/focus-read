import { describe, expect, it, vi } from "vitest";
import { MAX_ACTION_ITEMS, MAX_KEY_TERMS, OUTPUT_LIMITS } from "../constants";
import { collect, fromArray } from "../test/helpers";
import { streamReadingView } from "./readingView";
import type { ReadingViewInput } from "./types";

const input: ReadingViewInput = {
  title: "T",
  text: "Body.",
  lang: "en",
  outputLocale: "en",
  readingLevel: "standard",
};

const line = (value: Record<string, unknown>) => `${JSON.stringify(value)}\n`;

describe("streamReadingView", () => {
  it("streams every part in the model's order", async () => {
    const streamer = () =>
      fromArray([
        line({ type: "tldr", text: "Gist" }),
        line({ type: "actionItem", text: "Renew your passport" }),
        line({ type: "section", title: "S", summary: "Sum.", keyPoints: [] }),
        line({ type: "keyTerm", term: "Visa", explanation: "Entry permit." }),
      ]);

    expect(
      (await collect(streamReadingView(streamer, input, { apiKey: "k" }))).map(
        (chunk) => chunk.type,
      ),
    ).toEqual(["tldr", "actionItem", "section", "keyTerm"]);
  });

  it("caps action items and key terms", async () => {
    const streamer = () =>
      fromArray([
        ...Array.from({ length: MAX_ACTION_ITEMS + 3 }, (_, i) =>
          line({ type: "actionItem", text: `Do ${String(i)}` }),
        ),
        ...Array.from({ length: MAX_KEY_TERMS + 3 }, (_, i) =>
          line({ type: "keyTerm", term: `T${String(i)}`, explanation: "E." }),
        ),
      ]);

    const chunks = await collect(
      streamReadingView(streamer, input, { apiKey: "k" }),
    );
    expect(chunks.filter((c) => c.type === "actionItem")).toHaveLength(
      MAX_ACTION_ITEMS,
    );
    expect(chunks.filter((c) => c.type === "keyTerm")).toHaveLength(
      MAX_KEY_TERMS,
    );
  });

  it("enforces the shorter simple version even when the model over-delivers", async () => {
    const streamer = () =>
      fromArray([
        ...["a", "b", "c"].map((text) => line({ type: "tldr", text })),
        ...Array.from({ length: 6 }, (_, i) =>
          line({
            type: "section",
            title: `S${String(i)}`,
            summary: "Sum.",
            keyPoints: ["p1", "p2", "p3", "p4"],
          }),
        ),
      ]);

    const chunks = await collect(
      streamReadingView(
        streamer,
        { ...input, readingLevel: "simple" },
        { apiKey: "k" },
      ),
    );
    const sections = chunks.filter((c) => c.type === "section");

    expect(chunks.filter((c) => c.type === "tldr")).toHaveLength(
      OUTPUT_LIMITS.simple.tldr,
    );
    expect(sections).toHaveLength(OUTPUT_LIMITS.simple.section);
    for (const section of sections) {
      expect(section.keyPoints).toHaveLength(
        OUTPUT_LIMITS.simple.keyPointsPerSection,
      );
    }
  });

  it("does not retry when only action items came back", async () => {
    const streamer = vi.fn(() =>
      fromArray([line({ type: "actionItem", text: "Call the office" })]),
    );

    await collect(streamReadingView(streamer, input, { apiKey: "k" }));

    expect(streamer).toHaveBeenCalledTimes(1);
  });
});
