/** Decodes a byte stream to text, calling `onActivity` whenever data arrives. */
export async function* readTextStream(
  body: ReadableStream<Uint8Array>,
  onActivity: () => void,
): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let finished = false;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      onActivity();
      const text = decoder.decode(value, { stream: true });
      if (text !== "") yield text;
    }
    finished = true;
    const tail = decoder.decode();
    if (tail !== "") yield tail;
  } finally {
    if (!finished) await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

export interface IdleTimeout {
  readonly signal: AbortSignal;
  readonly timedOut: boolean;
  touch: () => void;
  dispose: () => void;
}

/**
 * An abort signal that fires when `parent` aborts, when the first `touch` does not happen
 * within `firstTimeoutMs`, or when later `touch` calls are more than `timeoutMs` apart.
 */
export function createIdleTimeout(
  timeoutMs: number,
  parent?: AbortSignal,
  firstTimeoutMs: number = timeoutMs,
): IdleTimeout {
  const controller = new AbortController();
  let timedOut = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const onParentAbort = () => controller.abort(parent?.reason);
  if (parent?.aborted) controller.abort(parent.reason);
  else parent?.addEventListener("abort", onParentAbort, { once: true });

  const arm = (ms: number) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, ms);
  };
  const touch = () => arm(timeoutMs);
  arm(firstTimeoutMs);

  return {
    signal: controller.signal,
    get timedOut() {
      return timedOut;
    },
    touch,
    dispose() {
      clearTimeout(timer);
      parent?.removeEventListener("abort", onParentAbort);
    },
  };
}
