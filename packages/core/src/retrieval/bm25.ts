import { BM25_B, BM25_K1 } from "../constants";
import type { Passage } from "./passages";
import { tokenize } from "./tokenize";

export interface ScoredPassage {
  passage: Passage;
  score: number;
}

export interface Bm25Index {
  /** Best-matching passages first; only passages with a score above zero, at most `k`. */
  search(query: string, k: number): ScoredPassage[];
}

interface IndexedPassage {
  passage: Passage;
  termCounts: ReadonlyMap<string, number>;
  length: number;
}

function countTerms(tokens: readonly string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const token of tokens) counts.set(token, (counts.get(token) ?? 0) + 1);
  return counts;
}

/**
 * Builds an Okapi BM25 index over the passages. Terms come from `tokenize`, so matching
 * ignores case, diacritics, stopwords and word endings beyond the stem prefix.
 */
export function createBm25Index(passages: Passage[], lang?: string): Bm25Index {
  const indexed: IndexedPassage[] = passages.map((passage) => {
    const tokens = tokenize(passage.text, lang);
    return { passage, termCounts: countTerms(tokens), length: tokens.length };
  });

  const documentFrequency = new Map<string, number>();
  let totalLength = 0;
  for (const { termCounts, length } of indexed) {
    totalLength += length;
    for (const term of termCounts.keys()) {
      documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1);
    }
  }
  const averageLength = indexed.length === 0 ? 0 : totalLength / indexed.length;

  const idf = (term: string): number => {
    const frequency = documentFrequency.get(term) ?? 0;
    return Math.log(1 + (indexed.length - frequency + 0.5) / (frequency + 0.5));
  };

  const score = (entry: IndexedPassage, terms: readonly string[]): number => {
    const lengthRatio = averageLength > 0 ? entry.length / averageLength : 0;
    const norm = BM25_K1 * (1 - BM25_B + BM25_B * lengthRatio);
    let total = 0;
    for (const term of terms) {
      const count = entry.termCounts.get(term) ?? 0;
      if (count === 0) continue;
      total += (idf(term) * count * (BM25_K1 + 1)) / (count + norm);
    }
    return total;
  };

  return {
    search(query, k) {
      const limit = Math.floor(k);
      if (!(limit > 0) || indexed.length === 0) return [];
      const terms = [...new Set(tokenize(query, lang))];
      if (terms.length === 0) return [];

      return indexed
        .map((entry) => ({
          passage: entry.passage,
          score: score(entry, terms),
        }))
        .filter((result) => result.score > 0)
        .sort((a, b) => b.score - a.score || a.passage.id - b.passage.id)
        .slice(0, limit);
    },
  };
}
