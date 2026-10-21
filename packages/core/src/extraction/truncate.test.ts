import { describe, expect, it } from "vitest";
import { truncateText } from "./truncate";

describe("truncateText", () => {
  it("returns short text unchanged", () => {
    expect(truncateText("Short.", 100)).toEqual({
      text: "Short.",
      truncated: false,
    });
  });

  it("cuts at the last paragraph break near the limit", () => {
    const text = `${"a".repeat(90)}\n\n${"b".repeat(50)}`;

    expect(truncateText(text, 100)).toEqual({
      text: "a".repeat(90),
      truncated: true,
    });
  });

  it("falls back to the last sentence end", () => {
    const text = `${"word ".repeat(17)}end. More words that go past the limit`;
    const result = truncateText(text, 100);

    expect(result.truncated).toBe(true);
    expect(result.text.endsWith("end.")).toBe(true);
  });

  it("falls back to a word boundary", () => {
    const result = truncateText("word ".repeat(40), 100);

    expect(result.truncated).toBe(true);
    expect(result.text.length).toBeLessThanOrEqual(100);
    expect(result.text.endsWith("word")).toBe(true);
  });

  it("hard-cuts text without any boundary", () => {
    expect(truncateText("x".repeat(150), 100)).toEqual({
      text: "x".repeat(100),
      truncated: true,
    });
  });
});
