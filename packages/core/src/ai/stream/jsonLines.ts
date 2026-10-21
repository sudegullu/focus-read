import type { z } from "zod";

/**
 * Extracts complete top-level `{...}` objects from streamed text, wherever they appear:
 * one per line (JSON Lines), several per line, pretty-printed across lines, or inside a
 * `[...]` array. Prose and code fences outside objects are ignored.
 *
 * Reading view objects never nest, so a `{` inside an unfinished object means that object
 * was malformed; it is dropped and scanning restarts there, so one bad object cannot
 * swallow the rest of the stream.
 */
export async function* extractJsonObjects(
  deltas: AsyncIterable<string>,
): AsyncGenerator<string> {
  let current = "";
  let inObject = false;
  let inString = false;
  let escaped = false;

  for await (const delta of deltas) {
    for (const char of delta) {
      if (!inObject) {
        if (char === "{") {
          inObject = true;
          current = "{";
        }
        continue;
      }

      if (inString) {
        current += char;
        if (escaped) escaped = false;
        else if (char === "\\") escaped = true;
        else if (char === '"') inString = false;
        continue;
      }

      if (char === "{") {
        current = "{";
        continue;
      }
      current += char;
      if (char === '"') inString = true;
      else if (char === "}") {
        yield current;
        inObject = false;
        current = "";
      }
    }
  }
}

/**
 * Parses streamed model output into objects that are valid JSON and match `schema`.
 * Anything else is skipped.
 */
export async function* parseJsonStream<T>(
  deltas: AsyncIterable<string>,
  schema: z.ZodType<T>,
): AsyncGenerator<T> {
  for await (const candidate of extractJsonObjects(deltas)) {
    let value: unknown;
    try {
      value = JSON.parse(candidate);
    } catch {
      continue;
    }
    const result = schema.safeParse(value);
    if (result.success) yield result.data;
  }
}
