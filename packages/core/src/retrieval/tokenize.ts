import { RETRIEVAL_STEM_PREFIX } from "../constants";
import { STOPWORDS } from "./stopwords";

const COMBINING_MARKS = /\p{M}/gu;
const DIGIT = /\p{Nd}/u;
const DOTLESS_I = /ı/g;

/**
 * Returns the canonical form of a BCP 47 language tag, or `undefined` (the runtime's default
 * locale) when the tag is missing or invalid, so callers never have to handle a `RangeError`.
 */
export function resolveLang(lang: string | undefined): string | undefined {
  if (lang === undefined) return undefined;
  try {
    return Intl.getCanonicalLocales(lang)[0];
  } catch (error) {
    if (error instanceof RangeError) return undefined;
    throw error;
  }
}

function fold(token: string, locale: string | undefined): string {
  return token
    .toLocaleLowerCase(locale)
    .normalize("NFD")
    .replace(COMBINING_MARKS, "")
    .replace(DOTLESS_I, "i");
}

/**
 * Folds a word so that spellings with and without diacritics match: lowercase in the given
 * language (so Turkish `İ` and `I` fold correctly), diacritics removed, dotless `ı` as `i`.
 */
export function normalizeToken(token: string, lang?: string): string {
  return fold(token, resolveLang(lang));
}

/**
 * Splits text into search terms: words, folded with `normalizeToken`, without stopwords and
 * single letters (numbers are kept), cut to `RETRIEVAL_STEM_PREFIX` code points as a crude stem.
 */
export function tokenize(text: string, lang?: string): string[] {
  const locale = resolveLang(lang);
  const segmenter = new Intl.Segmenter(locale, { granularity: "word" });
  const tokens: string[] = [];

  for (const part of segmenter.segment(text)) {
    if (!part.isWordLike) continue;
    const token = fold(part.segment, locale);
    if (STOPWORDS.has(token)) continue;

    const codePoints = Array.from(token);
    if (codePoints.length === 0) continue;
    if (codePoints.length === 1 && !DIGIT.test(token)) continue;

    tokens.push(
      codePoints.length > RETRIEVAL_STEM_PREFIX
        ? codePoints.slice(0, RETRIEVAL_STEM_PREFIX).join("")
        : token,
    );
  }
  return tokens;
}
