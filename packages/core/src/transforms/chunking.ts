import { CHUNK_MAX_CHARS } from "../constants";

function sentences(text: string, locale: string | undefined): string[] {
  const segmenter = new Intl.Segmenter(locale, { granularity: "sentence" });
  return Array.from(segmenter.segment(text), (part) =>
    part.segment.trim(),
  ).filter((sentence) => sentence !== "");
}

/**
 * Splits a long paragraph into shorter chunks of whole sentences, each at most
 * `maxChars` where possible. A single sentence longer than the limit stays whole.
 */
export function chunkParagraph(
  text: string,
  locale?: string,
  maxChars: number = CHUNK_MAX_CHARS,
): string[] {
  if (text.length <= maxChars) return [text];

  const chunks: string[] = [];
  let current = "";
  for (const sentence of sentences(text, locale)) {
    const candidate = current === "" ? sentence : `${current} ${sentence}`;
    if (current !== "" && candidate.length > maxChars) {
      chunks.push(current);
      current = sentence;
    } else {
      current = candidate;
    }
  }
  if (current !== "") chunks.push(current);
  return chunks;
}
