import { describe, expect, it } from "vitest";
import { readingProgress } from "./progress";

describe("readingProgress", () => {
  it("is the scrolled share of the scrollable height", () => {
    expect(readingProgress(250, 1_000, 500)).toBe(0.5);
  });

  it("clamps to 0..1", () => {
    expect(readingProgress(-10, 1_000, 500)).toBe(0);
    expect(readingProgress(900, 1_000, 500)).toBe(1);
  });

  it("counts content that fits on screen as fully read", () => {
    expect(readingProgress(0, 400, 500)).toBe(1);
  });
});
