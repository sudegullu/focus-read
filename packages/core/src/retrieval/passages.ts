import { RETRIEVAL_PASSAGE_CHARS } from "../constants";
import { resolveLang } from "./tokenize";

/** A stretch of the article, `text === source.slice(start, end)` (`end` exclusive). */
export interface Passage {
  id: number;
  start: number;
  end: number;
  text: string;
}

interface Span {
  start: number;
  end: number;
}

const WHITESPACE = /\s/;

function isWhitespaceAt(text: string, index: number): boolean {
  return WHITESPACE.test(text.charAt(index));
}

/** Shrinks the span to its non-whitespace core; `undefined` when nothing is left. */
function trimSpan(text: string, start: number, end: number): Span | undefined {
  let from = start;
  let to = end;
  while (from < to && isWhitespaceAt(text, from)) from++;
  while (to > from && isWhitespaceAt(text, to - 1)) to--;
  return from < to ? { start: from, end: to } : undefined;
}

/** Lines of the text (split at `\n`) without surrounding whitespace; blank lines are dropped. */
function paragraphSpans(text: string): Span[] {
  const spans: Span[] = [];
  let lineStart = 0;
  for (;;) {
    const newline = text.indexOf("\n", lineStart);
    const lineEnd = newline === -1 ? text.length : newline;
    const span = trimSpan(text, lineStart, lineEnd);
    if (span) spans.push(span);
    if (newline === -1) return spans;
    lineStart = newline + 1;
  }
}

function sentenceSpans(
  text: string,
  paragraph: Span,
  segmenter: Intl.Segmenter,
): Span[] {
  const spans: Span[] = [];
  const source = text.slice(paragraph.start, paragraph.end);
  for (const part of segmenter.segment(source)) {
    const start = paragraph.start + part.index;
    const span = trimSpan(text, start, start + part.segment.length);
    if (span) spans.push(span);
  }
  return spans;
}

/** Where to cut a piece that starts at `start` and may be at most `limit` characters long. */
function cutPoint(text: string, start: number, limit: number): number {
  const hardEnd = start + limit;
  // A piece of exactly `limit` characters is fine when whitespace follows it.
  if (isWhitespaceAt(text, hardEnd)) return hardEnd;
  for (let index = hardEnd - 1; index > start; index--) {
    if (isWhitespaceAt(text, index)) return index;
  }

  // No whitespace: cut hard, but never between the two halves of a surrogate pair.
  const around = text.slice(hardEnd - 1, hardEnd + 1);
  if (Array.from(around).length > 1) return hardEnd;
  return hardEnd - 1 > start ? hardEnd - 1 : hardEnd + 1;
}

/** Cuts a span longer than `limit` into pieces of at most `limit` characters. */
function cutSpan(text: string, span: Span, limit: number): Span[] {
  const pieces: Span[] = [];
  let start = span.start;
  while (span.end - start > limit) {
    const cut = cutPoint(text, start, limit);
    const piece = trimSpan(text, start, cut);
    if (piece) pieces.push(piece);
    start = cut;
    while (start < span.end && isWhitespaceAt(text, start)) start++;
  }
  pieces.push({ start, end: span.end });
  return pieces;
}

/** Joins consecutive spans while the joined text (gaps included) stays within `limit`. */
function packSpans(text: string, spans: Span[], limit: number): Passage[] {
  const passages: Passage[] = [];
  let current: Span | undefined;

  const flush = (): void => {
    if (!current) return;
    passages.push({
      id: passages.length + 1,
      start: current.start,
      end: current.end,
      text: text.slice(current.start, current.end),
    });
  };

  for (const span of spans) {
    if (current && span.end - current.start <= limit) {
      current = { start: current.start, end: span.end };
    } else {
      flush();
      current = span;
    }
  }
  flush();
  return passages;
}

/**
 * Splits article text into passages for retrieval. Paragraphs (lines) are packed together up
 * to `maxChars`; a longer paragraph is split at sentence boundaries, and a sentence longer
 * than `maxChars` at whitespace (or hard when it has none). Ids run 1..n in article order,
 * passages never overlap or start or end with whitespace, and every non-whitespace character
 * of `text` is in exactly one passage. An invalid `lang` falls back to the default locale.
 */
export function splitPassages(
  text: string,
  lang?: string,
  maxChars: number = RETRIEVAL_PASSAGE_CHARS,
): Passage[] {
  // At least one character per passage, so splitting always makes progress.
  const limit = Number.isNaN(maxChars)
    ? RETRIEVAL_PASSAGE_CHARS
    : Math.max(1, Math.floor(maxChars));
  const segmenter = new Intl.Segmenter(resolveLang(lang), {
    granularity: "sentence",
  });

  const spans = paragraphSpans(text).flatMap((paragraph) =>
    paragraph.end - paragraph.start <= limit
      ? [paragraph]
      : sentenceSpans(text, paragraph, segmenter).flatMap((sentence) =>
          cutSpan(text, sentence, limit),
        ),
  );
  return packSpans(text, spans, limit);
}
