import { describe, expect, it } from "vitest";
import { RETRIEVAL_PASSAGE_CHARS } from "../constants";
import { type Passage, splitPassages } from "./passages";

/** Asserts every documented invariant of `splitPassages` for one source text and limit. */
function expectInvariants(
  source: string,
  passages: Passage[],
  limit: number,
): void {
  const covered = new Array<number>(source.length).fill(0);
  let previousEnd = 0;

  passages.forEach((passage, index) => {
    expect(passage.id).toBe(index + 1);
    expect(passage.start).toBeGreaterThanOrEqual(previousEnd);
    expect(passage.end).toBeGreaterThan(passage.start);
    expect(passage.text).toBe(source.slice(passage.start, passage.end));
    expect(passage.text).toBe(passage.text.trim());
    expect(passage.text.length).toBeLessThanOrEqual(limit);
    // Throws on a lone surrogate, i.e. a code point cut in half.
    expect(() => encodeURIComponent(passage.text)).not.toThrow();

    previousEnd = passage.end;
    for (let i = passage.start; i < passage.end; i++) {
      covered[i] = (covered[i] ?? 0) + 1;
    }
  });

  for (let i = 0; i < source.length; i++) {
    const isWhitespace = /\s/.test(source.charAt(i));
    if (!isWhitespace) expect(covered[i]).toBe(1);
    expect(covered[i]).toBeLessThanOrEqual(1);
  }
}

function sentences(count: number): string {
  return Array.from(
    { length: count },
    (_, i) => `This is sentence number ${i + 1} of the paragraph.`,
  ).join(" ");
}

const INPUTS: Record<string, string> = {
  "single short line": "Just one short line.",
  "short paragraphs with blank lines":
    "First.\n\nSecond paragraph here.\n   \nThird.\n\n\n\nFourth one.",
  "long paragraphs": `${sentences(40)}\n\n${sentences(25)}\n${sentences(3)}`,
  "one overlong sentence with whitespace": "word ".repeat(600).trim(),
  "one overlong sentence without whitespace": "x".repeat(2_500),
  "overlong text of surrogate pairs": "\u{1F600}".repeat(700),
  "overlong words and spaces mixed": `${"a".repeat(130)} ${"b".repeat(75)}  ${"c".repeat(400)}`,
  "CRLF text":
    "Line one.\r\nLine two is a bit longer.\r\n\r\n\r\nLine three.\r\n",
  "many short paragraphs": Array.from(
    { length: 300 },
    (_, i) => `Paragraph ${i}.`,
  ).join("\n"),
  "unusual whitespace": "   padded  \n\t\n another \n x y \n",
  "Turkish text": `${"Öğrenciler sınava çalışıyor. İstanbul'da hava güzel. ".repeat(30)}\nSon satır.`,
  "text with a long unbroken URL": `See ${"https://example.com/".repeat(30)} for details. Done.`,
};

const LIMITS = [3, 7, 40, 100, 333, RETRIEVAL_PASSAGE_CHARS];

describe("splitPassages", () => {
  for (const [name, source] of Object.entries(INPUTS)) {
    for (const limit of LIMITS) {
      it(`keeps every invariant: ${name}, limit ${limit}`, () => {
        expectInvariants(source, splitPassages(source, "en", limit), limit);
        expectInvariants(source, splitPassages(source, "tr", limit), limit);
      });
    }
  }

  it("returns no passages for empty or whitespace-only text", () => {
    expect(splitPassages("")).toEqual([]);
    expect(splitPassages("   \n\t \r\n  \n")).toEqual([]);
    expect(splitPassages("  ")).toEqual([]);
  });

  it("packs short paragraphs into one passage with exact offsets", () => {
    const source = "Alpha.\nBeta.\n\nGamma.";

    expect(splitPassages(source)).toEqual([
      { id: 1, start: 0, end: source.length, text: source },
    ]);
  });

  it("excludes leading and trailing whitespace of the text", () => {
    const source = "  \n  Hello world.  \n\n";
    const start = source.indexOf("Hello");

    expect(splitPassages(source)).toEqual([
      {
        id: 1,
        start,
        end: start + "Hello world.".length,
        text: "Hello world.",
      },
    ]);
  });

  it("starts a new passage when joining would exceed the limit", () => {
    // "aaaa\nbbbb" is 9 characters long, newline included.
    expect(splitPassages("aaaa\nbbbb", "en", 9).map((p) => p.text)).toEqual([
      "aaaa\nbbbb",
    ]);
    expect(splitPassages("aaaa\nbbbb", "en", 8)).toEqual([
      { id: 1, start: 0, end: 4, text: "aaaa" },
      { id: 2, start: 5, end: 9, text: "bbbb" },
    ]);
  });

  it("treats lines of only whitespace as separators", () => {
    const passages = splitPassages("one\n \t \ntwo", "en", 5);

    expect(passages.map((p) => p.text)).toEqual(["one", "two"]);
  });

  it("handles CRLF line endings without carrying the carriage return", () => {
    const source = "First line.\r\nSecond line.\r\n";
    const passages = splitPassages(source, "en", 12);

    expect(passages.map((p) => p.text)).toEqual([
      "First line.",
      "Second line.",
    ]);
    expect(passages.every((p) => !p.text.includes("\r"))).toBe(true);
  });

  it("splits a long paragraph at sentence boundaries", () => {
    const source =
      "First sentence is here. Second sentence is here. Third sentence is here.";

    expect(splitPassages(source, "en", 50).map((p) => p.text)).toEqual([
      "First sentence is here. Second sentence is here.",
      "Third sentence is here.",
    ]);
  });

  it("splits a Turkish paragraph at sentence boundaries", () => {
    const source = "Bu bir cümle. Bu da ikinci cümle. Üçüncü.";

    expect(splitPassages(source, "tr", 20).map((p) => p.text)).toEqual([
      "Bu bir cümle.",
      "Bu da ikinci cümle.",
      "Üçüncü.",
    ]);
  });

  it("cuts a sentence longer than the limit at the last whitespace", () => {
    expect(
      splitPassages("aaaa bbbb cccc dddd", "en", 10).map((p) => p.text),
    ).toEqual(["aaaa bbbb", "cccc dddd"]);
  });

  it("allows a piece of exactly the limit when whitespace follows it", () => {
    expect(splitPassages("aaaaa bbbbb", "en", 5).map((p) => p.text)).toEqual([
      "aaaaa",
      "bbbbb",
    ]);
  });

  it("cuts hard at the limit when a sentence has no whitespace", () => {
    expect(splitPassages("abcdefghij", "en", 4)).toEqual([
      { id: 1, start: 0, end: 4, text: "abcd" },
      { id: 2, start: 4, end: 8, text: "efgh" },
      { id: 3, start: 8, end: 10, text: "ij" },
    ]);
  });

  it("never cuts a surrogate pair in half", () => {
    const passages = splitPassages("\u{1F600}".repeat(6), "en", 3);

    expect(passages.map((p) => p.text)).toEqual([
      "\u{1F600}",
      "\u{1F600}",
      "\u{1F600}",
      "\u{1F600}",
      "\u{1F600}",
      "\u{1F600}",
    ]);
  });

  it("uses the default limit of RETRIEVAL_PASSAGE_CHARS", () => {
    const source = Array.from({ length: 400 }, (_, i) => `Line ${i}.`).join(
      "\n",
    );
    const passages = splitPassages(source);

    expect(passages.length).toBeGreaterThan(1);
    expect(
      passages.every((p) => p.text.length <= RETRIEVAL_PASSAGE_CHARS),
    ).toBe(true);
    expectInvariants(source, passages, RETRIEVAL_PASSAGE_CHARS);
  });

  it("does not throw on an invalid language tag and falls back to the default locale", () => {
    const source = `${sentences(30)}\nSecond paragraph.`;

    for (const lang of ["not a tag!", "", "en_US"]) {
      expect(() => splitPassages(source, lang, 200)).not.toThrow();
      expect(splitPassages(source, lang, 200)).toEqual(
        splitPassages(source, undefined, 200),
      );
    }
  });

  it("makes progress for degenerate limits", () => {
    for (const limit of [0, -5, 0.4, Number.NaN]) {
      const source = "ab cd\nef";
      expect(() => splitPassages(source, "en", limit)).not.toThrow();
      expect(splitPassages(source, "en", limit).length).toBeGreaterThan(0);
    }
  });
});
