import { describe, expect, it } from "vitest";
import {
  FALLBACK_LINE_HEIGHT_PX,
  FOCUS_PADDING_PX,
  RULER_HEIGHT_IN_LINES,
} from "../constants";
import { focusRect, lineHeightPx, rulerRect } from "./overlayGeometry";

describe("lineHeightPx", () => {
  it("reads pixel, unitless and normal line heights", () => {
    expect(lineHeightPx("28px", "16px")).toBe(28);
    expect(lineHeightPx("1.5", "20px")).toBe(30);
    expect(lineHeightPx("normal", "20px")).toBe(24);
  });

  it("falls back when values cannot be read", () => {
    expect(lineHeightPx("inherit", "16px")).toBe(FALLBACK_LINE_HEIGHT_PX);
    expect(lineHeightPx("1.5", "")).toBe(FALLBACK_LINE_HEIGHT_PX);
  });
});

describe("rulerRect", () => {
  it("is a full-width band centred on the pointer", () => {
    const rect = rulerRect(300, 20, 1_200);
    expect(rect.height).toBe(20 * RULER_HEIGHT_IN_LINES);
    expect(rect.top + rect.height / 2).toBe(300);
    expect(rect).toMatchObject({ left: 0, width: 1_200 });
  });
});

describe("focusRect", () => {
  it("pads the block on every side", () => {
    expect(focusRect({ top: 100, left: 50, width: 400, height: 60 })).toEqual({
      top: 100 - FOCUS_PADDING_PX,
      left: 50 - FOCUS_PADDING_PX,
      width: 400 + 2 * FOCUS_PADDING_PX,
      height: 60 + 2 * FOCUS_PADDING_PX,
    });
  });
});
