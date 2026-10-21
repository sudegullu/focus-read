import { FOCUS_EMPHASIS_RATIO, FOCUS_EMPHASIS_SHORT_WORD } from "../constants";

export interface EmphasisSegment {
  text: string;
  emphasis: boolean;
}

const WORD = /([\p{L}\p{N}]+)/u;

function emphasisLength(word: string): number {
  const letters = Array.from(word).length;
  return letters <= FOCUS_EMPHASIS_SHORT_WORD
    ? 1
    : Math.ceil(letters * FOCUS_EMPHASIS_RATIO);
}

/**
 * Focus emphasis: bolds the beginning of every word to give the eye fixation points.
 * Returns segments for rendering; adjacent plain text is merged.
 */
export function focusEmphasis(text: string): EmphasisSegment[] {
  const segments: EmphasisSegment[] = [];
  const pushPlain = (plain: string) => {
    if (plain === "") return;
    const last = segments.at(-1);
    if (last && !last.emphasis) last.text += plain;
    else segments.push({ text: plain, emphasis: false });
  };

  text.split(WORD).forEach((part, index) => {
    // split() with a capture group puts words at odd indexes.
    if (index % 2 === 0) {
      pushPlain(part);
      return;
    }
    const letters = Array.from(part);
    const cut = emphasisLength(part);
    segments.push({ text: letters.slice(0, cut).join(""), emphasis: true });
    pushPlain(letters.slice(cut).join(""));
  });
  return segments;
}
