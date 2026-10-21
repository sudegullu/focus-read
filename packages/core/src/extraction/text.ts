const BLOCK_SELECTOR =
  "h1,h2,h3,h4,h5,h6,p,li,blockquote,pre,figcaption,dt,dd,th,td";
const HEADING = /^H([1-6])$/;
const WORD_CHAR = /[\p{L}\p{N}]/u;

function normalizeWhitespace(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function blockToText(block: Element): string {
  if (block.tagName === "PRE")
    return (block.textContent ?? "").replace(/\n{3,}/g, "\n\n").trim();

  const text = normalizeWhitespace(block.textContent ?? "");
  if (text === "") return "";

  const heading = HEADING.exec(block.tagName);
  if (heading) return `${"#".repeat(Number(heading[1]))} ${text}`;
  if (block.tagName === "LI") return `- ${text}`;
  return text;
}

/**
 * Converts article content to plain text with one paragraph per block.
 * Headings are kept as Markdown-style markers so the model sees the structure.
 */
export function elementToText(root: Element): string {
  const blocks = Array.from(root.querySelectorAll(BLOCK_SELECTOR)).filter(
    (block) => block.querySelector(BLOCK_SELECTOR) === null,
  );
  if (blocks.length === 0) return normalizeWhitespace(root.textContent ?? "");

  return blocks
    .map(blockToText)
    .filter((text) => text !== "")
    .join("\n\n");
}

export function countWords(text: string): number {
  return text.split(/\s+/).filter((token) => WORD_CHAR.test(token)).length;
}
