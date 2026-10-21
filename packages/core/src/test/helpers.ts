export async function* fromArray<T>(items: readonly T[]): AsyncGenerator<T> {
  for (const item of items) {
    await Promise.resolve();
    yield item;
  }
}

export async function collect<T>(iterable: AsyncIterable<T>): Promise<T[]> {
  const items: T[] = [];
  for await (const item of iterable) items.push(item);
  return items;
}

const encoder = new TextEncoder();

/** A streaming Response that emits `chunks` and errors like real fetch when `signal` aborts. */
export function streamingResponse(
  chunks: readonly string[],
  options: {
    signal?: AbortSignal | null;
    keepOpen?: boolean;
    status?: number;
  } = {},
): Response {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      if (!options.keepOpen) controller.close();
      options.signal?.addEventListener("abort", () => {
        try {
          controller.error(options.signal?.reason);
        } catch {
          // Stream already closed.
        }
      });
    },
  });
  return new Response(body, {
    status: options.status ?? 200,
    headers: { "content-type": "text/event-stream" },
  });
}

/** Encodes text deltas as an OpenAI-style chat completion SSE stream. */
export function openAIStream(deltas: readonly string[], done = true): string[] {
  const events = deltas.map(
    (content) =>
      `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`,
  );
  return done ? [...events, "data: [DONE]\n\n"] : events;
}

/** URL of a mocked fetch call, whatever form the caller passed it in. */
export function requestUrl(input: string | URL | Request | undefined): string {
  if (input === undefined) return "";
  if (typeof input === "string") return input;
  return input instanceof URL ? input.href : input.url;
}

/** Parsed JSON body of a mocked fetch call; `undefined` when it has no string body. */
export function requestJson(init: RequestInit | undefined): unknown {
  return typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
}
