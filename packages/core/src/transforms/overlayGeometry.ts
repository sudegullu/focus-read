import {
  FALLBACK_LINE_HEIGHT_PX,
  FOCUS_PADDING_PX,
  NORMAL_LINE_HEIGHT_RATIO,
  RULER_HEIGHT_IN_LINES,
} from "../constants";

export interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

/**
 * Line height in pixels from computed CSS values: "28px", "normal", or a unitless
 * multiplier, relative to `fontSize` ("16px").
 */
export function lineHeightPx(lineHeight: string, fontSize: string): number {
  const size = Number.parseFloat(fontSize);
  if (lineHeight === "normal") {
    return Number.isFinite(size)
      ? size * NORMAL_LINE_HEIGHT_RATIO
      : FALLBACK_LINE_HEIGHT_PX;
  }
  const value = Number.parseFloat(lineHeight);
  if (!Number.isFinite(value) || value <= 0) return FALLBACK_LINE_HEIGHT_PX;
  if (lineHeight.endsWith("px")) return value;
  return Number.isFinite(size) ? value * size : FALLBACK_LINE_HEIGHT_PX;
}

/** Full-width reading ruler band centred on the pointer. */
export function rulerRect(
  pointerY: number,
  lineHeight: number,
  viewportWidth: number,
): Rect {
  const height = lineHeight * RULER_HEIGHT_IN_LINES;
  return { top: pointerY - height / 2, left: 0, width: viewportWidth, height };
}

/** Bright area around a focused block, padded so text is not flush with the dimming. */
export function focusRect(block: Rect): Rect {
  return {
    top: block.top - FOCUS_PADDING_PX,
    left: block.left - FOCUS_PADDING_PX,
    width: block.width + FOCUS_PADDING_PX * 2,
    height: block.height + FOCUS_PADDING_PX * 2,
  };
}
