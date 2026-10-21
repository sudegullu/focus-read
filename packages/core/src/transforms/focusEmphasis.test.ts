import { describe, expect, it } from "vitest";
import { focusEmphasis } from "./focusEmphasis";

const render = (text: string) =>
  focusEmphasis(text)
    .map((segment) => (segment.emphasis ? `[${segment.text}]` : segment.text))
    .join("");

describe("focusEmphasis", () => {
  it("bolds the start of each word and keeps the text unchanged", () => {
    const text = "Reading is easier, now.";
    // 7 letters × 0.4 → 3; 6 → 3; up to 3 letters → 1.
    expect(render(text)).toBe("[Rea]ding [i]s [eas]ier, [n]ow.");
    expect(
      focusEmphasis(text)
        .map((segment) => segment.text)
        .join(""),
    ).toBe(text);
  });

  it("handles Turkish letters and numbers", () => {
    expect(render("Çalışmak 2026 ğüşiöç")).toBe("[Çalı]şmak [20]26 [ğüş]iöç");
  });

  it("merges punctuation and spaces into plain segments", () => {
    expect(focusEmphasis("a, b")).toEqual([
      { text: "a", emphasis: true },
      { text: ", ", emphasis: false },
      { text: "b", emphasis: true },
    ]);
  });
});
