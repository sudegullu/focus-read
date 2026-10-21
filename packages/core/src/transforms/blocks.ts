export type ReadingBlock =
  | { type: "heading"; level: number; text: string }
  | { type: "paragraph"; text: string }
  | { type: "listItem"; text: string };

const HEADING = /^(#{1,6}) (.+)$/s;
const LIST_ITEM = /^- (.+)$/s;

/**
 * Parses extracted article text (one block per paragraph, "#" heading and "- " list
 * markers, as produced by extraction) into typed blocks for rendering.
 */
export function textToBlocks(text: string): ReadingBlock[] {
  return text
    .split(/\n{2,}/)
    .map((raw) => raw.trim())
    .filter((raw) => raw !== "")
    .map((raw): ReadingBlock => {
      const heading = HEADING.exec(raw);
      if (heading?.[1] && heading[2]) {
        return { type: "heading", level: heading[1].length, text: heading[2] };
      }
      const item = LIST_ITEM.exec(raw);
      if (item?.[1]) return { type: "listItem", text: item[1] };
      return { type: "paragraph", text: raw };
    });
}
