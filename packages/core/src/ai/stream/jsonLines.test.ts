import { describe, expect, it } from "vitest";
import { readingViewChunkSchema } from "../schemas/readingViewChunk";
import { collect, fromArray } from "../../test/helpers";
import { extractJsonObjects, parseJsonStream } from "./jsonLines";

const parse = (deltas: string[]) =>
  collect(parseJsonStream(fromArray(deltas), readingViewChunkSchema));

describe("extractJsonObjects", () => {
  it("finds objects split across deltas, ignoring text around them", async () => {
    expect(
      await collect(
        extractJsonObjects(fromArray(['Sure! {"a"', ':1} and {"b":', "2}\n"])),
      ),
    ).toEqual(['{"a":1}', '{"b":2}']);
  });

  it("does not treat braces or quotes inside strings as structure", async () => {
    expect(
      await collect(extractJsonObjects(fromArray(['{"t":"a } \\" {"}']))),
    ).toEqual(['{"t":"a } \\" {"}']);
  });

  it("drops a broken object and recovers at the next one", async () => {
    expect(
      await collect(
        extractJsonObjects(fromArray(['{"type":"tldr",\n{"ok":true}'])),
      ),
    ).toEqual(['{"ok":true}']);
  });
});

describe("parseJsonStream", () => {
  it("parses JSON Lines as each object completes", async () => {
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

  it("accepts pretty-printed objects, arrays and code fences", async () => {
    expect(
      await parse([
        '```json\n[\n  {\n    "type": "tldr",\n',
        '    "text": "Pretty"\n  },\n  {"type":"section","title":"T","summary":"S",',
        '"keyPoints":["a","b"]}\n]\n```',
      ]),
    ).toEqual([
      { type: "tldr", text: "Pretty" },
      { type: "section", title: "T", summary: "S", keyPoints: ["a", "b"] },
    ]);
  });

  it("skips invalid JSON and schema mismatches", async () => {
    expect(
      await parse([
        "Here is the summary:\n",
        '{"type":"tldr","text":"Kept"}\n',
        '{"type":"tldr","text":""}\n',
        '{"type":"unknown","text":"x"}\n',
        "{not json}\n",
      ]),
    ).toEqual([{ type: "tldr", text: "Kept" }]);
  });
});
