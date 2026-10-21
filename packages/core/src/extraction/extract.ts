import { Readability } from "@mozilla/readability";
import { MIN_ARTICLE_CHARS } from "../constants";
import { countWords, elementToText } from "./text";

export interface Article {
  title: string;
  text: string;
  wordCount: number;
  lang: string | undefined;
}

export type ExtractionResult =
  | { status: "ok"; article: Article }
  | { status: "no_content" }
  | { status: "extension_page" };

const ELEMENT_NODE = 1;
const DOCUMENT_NODE = 9;

function isDocument(node: Node): node is Document {
  return node.nodeType === DOCUMENT_NODE;
}

function isElement(node: Node): node is Element {
  return node.nodeType === ELEMENT_NODE;
}

/** Extracts the main article from a page. Does not modify `doc`. */
export function extractArticle(doc: Document): ExtractionResult {
  // Readability mutates the document it parses.
  const clone = doc.cloneNode(true);
  if (!isDocument(clone)) return { status: "no_content" };

  const parsed = new Readability<Node>(clone, {
    serializer: (node) => node,
  }).parse();
  const content = parsed?.content;
  if (!content || !isElement(content)) return { status: "no_content" };

  const text = elementToText(content);
  if (text.length < MIN_ARTICLE_CHARS) return { status: "no_content" };

  return {
    status: "ok",
    article: {
      title: parsed.title?.trim() || doc.title.trim(),
      text,
      wordCount: countWords(text),
      lang: parsed.lang || doc.documentElement.lang || undefined,
    },
  };
}
