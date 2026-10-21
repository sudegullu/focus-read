import { describe, expect, it } from "vitest";
import { chunkParagraph } from "./chunking";

describe("chunkParagraph", () => {
  it("keeps short paragraphs whole", () => {
    expect(chunkParagraph("One. Two.", "en", 100)).toEqual(["One. Two."]);
  });

  it("groups whole sentences up to the limit", () => {
    const text =
      "First sentence here. Second one is here. Third comes now. Fourth.";
    const chunks = chunkParagraph(text, "en", 45);

    expect(chunks).toEqual([
      "First sentence here. Second one is here.",
      "Third comes now. Fourth.",
    ]);
    expect(chunks.join(" ")).toBe(text);
  });

  it("never splits inside a sentence, even a long one", () => {
    const long = `${"word ".repeat(30).trim()}.`;
    expect(chunkParagraph(`${long} Short.`, "en", 40)).toEqual([
      long,
      "Short.",
    ]);
  });

  it("handles Turkish text", () => {
    expect(
      chunkParagraph("Bu bir cümle. Bu da ikinci cümle. Üçüncü.", "tr", 20),
    ).toEqual(["Bu bir cümle.", "Bu da ikinci cümle.", "Üçüncü."]);
  });
});
