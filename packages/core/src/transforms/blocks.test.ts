import { describe, expect, it } from "vitest";
import { textToBlocks } from "./blocks";

describe("textToBlocks", () => {
  it("parses headings, list items and paragraphs from extracted text", () => {
    expect(
      textToBlocks(
        "# Title\n\nIntro text.\n\n## Steps\n\n- First\n\n- Second\n\n\n\nEnd.",
      ),
    ).toEqual([
      { type: "heading", level: 1, text: "Title" },
      { type: "paragraph", text: "Intro text." },
      { type: "heading", level: 2, text: "Steps" },
      { type: "listItem", text: "First" },
      { type: "listItem", text: "Second" },
      { type: "paragraph", text: "End." },
    ]);
  });

  it("treats markers without a following space as text", () => {
    expect(textToBlocks("#hashtag and -dash")).toEqual([
      { type: "paragraph", text: "#hashtag and -dash" },
    ]);
  });
});
