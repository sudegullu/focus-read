import { describe, expect, it } from "vitest";
import { readingViewChunkSchema } from "../schemas/readingViewChunk";
import { collect, fromArray } from "../../test/helpers";
import { parseJsonLines, splitLines } from "./jsonLines";

describe("splitLines", () => {
  it("joins deltas into complete lines and drops blank ones", async () => {
    expect(
      await collect(
        splitLines(fromArray(['{"a"', ":1}\n\n  ", '{"b":2}\n', "tail"])),
      ),
    ).toEqual(['{"a":1}', '{"b":2}', "tail"]);
  });
});

describe("parseJsonLines", () => {
  const parse = (deltas: string[]) =>
    collect(parseJsonLines(fromArray(deltas), readingViewChunkSchema));

  it("yields each valid line as soon as it is complete", async () => {
    expect(
      await parse([
        '{"type":"tldr","te',
        'xt":"First"}\n{"type":"tldr","text":"Second"}',
      ]),
    ).toEqual([
      { type: "tldr", text: "First" },
      { type: "tldr", text: "Second" },
    ]);
  });

  it("skips code fences, prose, invalid JSON and schema mismatches", async () => {
    expect(
      await parse([
        "```json\n",
        "Here is the summary:\n",
        '{"type":"tldr","text":"Kept"}\n',
        '{"type":"tldr","text":""}\n',
        '{"type":"unknown","text":"x"}\n',
        '{"type":"tldr",\n',
        "```",
      ]),
    ).toEqual([{ type: "tldr", text: "Kept" }]);
  });
});
