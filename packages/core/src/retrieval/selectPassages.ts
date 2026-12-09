import { RETRIEVAL_TOP_K } from "../constants";
import { createBm25Index } from "./bm25";
import type { Passage } from "./passages";

function totalChars(passages: readonly Passage[]): number {
  return passages.reduce((sum, passage) => sum + passage.text.length, 0);
}

/** First passages, in the order given, while the running total stays within `maxChars`. */
function takeFromStart(passages: Passage[], maxChars: number): Passage[] {
  const taken: Passage[] = [];
  let total = 0;
  for (const passage of passages) {
    total += passage.text.length;
    if (total > maxChars) break;
    taken.push(passage);
  }
  return taken;
}

/** Hits in score order, skipping any that would push the total over `maxChars`. */
function takeHits(hits: readonly Passage[], maxChars: number): Passage[] {
  const taken: Passage[] = [];
  let total = 0;
  for (const passage of hits) {
    if (total + passage.text.length > maxChars) continue;
    total += passage.text.length;
    taken.push(passage);
  }
  return taken;
}

/**
 * Picks the passages to send for a question, at most `maxChars` characters of them. A whole
 * article that fits is returned as is. Otherwise the best BM25 matches are chosen; a question
 * without matches falls back to the start of the article. Never empty for non-empty input
 * (a single passage larger than `maxChars` is returned rather than nothing). Article order.
 */
export function selectPassages(
  passages: Passage[],
  question: string,
  maxChars: number,
  lang?: string,
): Passage[] {
  if (passages.length === 0) return [];
  const byId = (a: Passage, b: Passage): number => a.id - b.id;
  if (totalChars(passages) <= maxChars) return [...passages].sort(byId);

  const hits = createBm25Index(passages, lang)
    .search(question, RETRIEVAL_TOP_K)
    .map((hit) => hit.passage);
  const chosen =
    hits.length === 0
      ? takeFromStart(passages, maxChars)
      : takeHits(hits, maxChars);

  const best = hits[0] ?? passages[0];
  if (chosen.length === 0 && best) return [best];
  return chosen.sort(byId);
}
