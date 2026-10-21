import type { z } from "zod";

const CODE_FENCE = /^```/;

/** Splits streamed text deltas into complete, trimmed, non-empty lines. */
export async function* splitLines(
  deltas: AsyncIterable<string>,
): AsyncGenerator<string> {
  let buffer = "";
  for await (const delta of deltas) {
    buffer += delta;
    let newline = buffer.indexOf("\n");
    while (newline !== -1) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (line !== "") yield line;
      newline = buffer.indexOf("\n");
    }
  }
  const last = buffer.trim();
  if (last !== "") yield last;
}

/**
 * Parses a JSON Lines stream, yielding only lines that are valid JSON and match `schema`.
 * Malformed lines and Markdown code fences (which models sometimes add) are skipped.
 */
export async function* parseJsonLines<T>(
  deltas: AsyncIterable<string>,
  schema: z.ZodType<T>,
): AsyncGenerator<T> {
  for await (const line of splitLines(deltas)) {
    if (CODE_FENCE.test(line)) continue;
    let value: unknown;
    try {
      value = JSON.parse(line);
    } catch {
      continue;
    }
    const result = schema.safeParse(value);
    if (result.success) yield result.data;
  }
}
