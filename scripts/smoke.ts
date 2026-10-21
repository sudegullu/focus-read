/**
 * Diagnostics against live AI providers, outside the extension.
 *
 *   bun run smoke <url> [--provider nvidia|groq|gemini|openrouter|anthropic|openai] [--model <id>]
 *                       [--max-chars <n>] [--locale en|tr] [--raw] [--simple]
 *     Runs the real reading view pipeline (extraction → prompt → provider → JSON Lines).
 *     --raw also prints the model's raw output for each attempt.
 *
 *   bun run smoke --list-models [--provider <id>]
 *     Prints the models the key can use.
 *
 *   bun run smoke --ping
 *     NVIDIA only: sends a tiny request to each candidate model in parallel.
 *
 * Reads the key from <PROVIDER>_API_KEY, e.g. GROQ_API_KEY (see API_KEY_ENV).
 * OpenAI and Gemini have no default model: pass --model (or run --list-models).
 * Never prints the key or the request body.
 */
import {
  type AIProvider,
  AIProviderError,
  DEFAULT_PROVIDER_ID,
  PROVIDER_IDS,
  PROVIDERS,
  type ProviderId,
  type ReadingViewChunk,
  detectLocale,
  type Locale,
  NVIDIA_DEFAULT_MODEL,
  runReadingView,
} from "@focusread/core";
import { extractArticle } from "@focusread/core/extraction";
import { createProvider, NVIDIA_BASE_URL } from "@focusread/core/providers";
import { JSDOM } from "jsdom";

const ERROR_BODY_PREVIEW_CHARS = 300;
const PING_TIMEOUT_MS = 45_000;
const PING_CANDIDATES = [
  NVIDIA_DEFAULT_MODEL,
  "deepseek-ai/deepseek-v4.1-flash",
  "z-ai/glm-5.3-flash",
  "google/gemma-4-31b-it",
  "nvidia/nemotron-nano-3-30b-a3b",
  "moonshotai/kimi-k2.6",
  "openai/gpt-oss-20b",
  "mistralai/mistral-large-2-instruct",
  "google/gemma-3-12b-it",
  "nv-mistralai/mistral-nemo-12b-instruct",
  "mistralai/mistral-7b-instruct-v0.3",
];

const start = performance.now();
const seconds = (from: number) =>
  `${((performance.now() - from) / 1_000).toFixed(1)}s`;
const log = (message: string) => console.log(`[${seconds(start)}] ${message}`);

const API_KEY_ENV: Record<ProviderId, string> = {
  nvidia: "NVIDIA_API_KEY",
  groq: "GROQ_API_KEY",
  anthropic: "ANTHROPIC_API_KEY",
  openai: "OPENAI_API_KEY",
  gemini: "GEMINI_API_KEY",
  openrouter: "OPENROUTER_API_KEY",
};

function isProviderId(value: string | undefined): value is ProviderId {
  return (PROVIDER_IDS as readonly (string | undefined)[]).includes(value);
}

interface Args {
  providerId: ProviderId;
  url: string | undefined;
  model: string | undefined;
  maxChars: number | undefined;
  ping: boolean;
  listModels: boolean;
  raw: boolean;
  simple: boolean;
  locale: Locale;
}

function parseArgs(argv: string[]): Args {
  const args: Args = {
    providerId: DEFAULT_PROVIDER_ID,
    url: undefined,
    model: undefined,
    maxChars: undefined,
    ping: false,
    listModels: false,
    locale: "en",
    raw: false,
    simple: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--ping") args.ping = true;
    else if (arg === "--list-models") args.listModels = true;
    else if (arg === "--provider") {
      const id = argv[++i];
      if (!isProviderId(id)) {
        console.error(`--provider must be one of: ${PROVIDER_IDS.join(", ")}`);
        process.exit(1);
      }
      args.providerId = id;
    } else if (arg === "--raw") args.raw = true;
    else if (arg === "--simple") args.simple = true;
    else if (arg === "--locale") args.locale = detectLocale([argv[++i] ?? ""]);
    else if (arg === "--model") args.model = argv[++i];
    else if (arg === "--max-chars") args.maxChars = Number(argv[++i]);
    else if (arg !== undefined && !arg.startsWith("--")) args.url = arg;
  }
  return args;
}

function requestUrl(input: string | URL | Request): string {
  if (typeof input === "string") return input;
  return input instanceof URL ? input.href : input.url;
}

async function errorPreview(response: Response): Promise<string> {
  const text = await response.clone().text();
  return text.slice(0, ERROR_BODY_PREVIEW_CHARS).replace(/\s+/g, " ");
}

/** Prints what the model actually streamed: answer text, hidden reasoning size, finish reason. */
async function dumpStream(response: Response) {
  const text = await response.text();
  let content = "";
  let reasoningChars = 0;
  let finishReason: unknown;
  for (const line of text.split("\n")) {
    if (!line.startsWith("data: ") || line === "data: [DONE]") continue;
    try {
      const event = JSON.parse(line.slice("data: ".length)) as {
        choices?: {
          delta?: {
            content?: string | null;
            reasoning_content?: string | null;
            reasoning?: string | null;
          };
          finish_reason?: unknown;
        }[];
      };
      const choice = event.choices?.[0];
      content += choice?.delta?.content ?? "";
      reasoningChars += (
        choice?.delta?.reasoning_content ??
        choice?.delta?.reasoning ??
        ""
      ).length;
      if (choice?.finish_reason) finishReason = choice.finish_reason;
    } catch {
      // Not JSON; ignore.
    }
  }
  console.log("----- raw model output -----");
  console.log(content === "" ? "(empty)" : content);
  console.log(
    `----- reasoning chars: ${reasoningChars}, finish_reason: ${String(finishReason)} -----`,
  );
}

/** fetch that logs status and timing, plus the error body preview (never the request body). */
function createLoggingFetch(raw: boolean): typeof fetch {
  return async (input, init) => {
    log(`→ ${init?.method ?? "GET"} ${requestUrl(input)}`);
    const response = await fetch(input, init);
    log(`← HTTP ${response.status} ${response.statusText}`);
    if (!response.ok) log(`  error body: ${await errorPreview(response)}`);
    else if (raw) void dumpStream(response.clone());
    return response;
  };
}

async function pingModel(apiKey: string, model: string): Promise<string> {
  const from = performance.now();
  try {
    const response = await fetch(`${NVIDIA_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: "Reply with the word: ok" }],
        max_tokens: 16,
        stream: false,
      }),
      signal: AbortSignal.timeout(PING_TIMEOUT_MS),
    });
    const detail = response.ok ? "" : `  ${await errorPreview(response)}`;
    return `${response.ok ? "OK  " : "FAIL"} ${response.status} ${seconds(from).padStart(6)}  ${model}${detail}`;
  } catch (error) {
    const reason =
      error instanceof Error && error.name === "TimeoutError"
        ? `no answer within ${PING_TIMEOUT_MS / 1_000}s`
        : String(error);
    return `FAIL --- ${seconds(from).padStart(6)}  ${model}  ${reason}`;
  }
}

async function ping(apiKey: string) {
  log(`Pinging ${PING_CANDIDATES.length} models in parallel…`);
  const results = await Promise.all(
    PING_CANDIDATES.map((model) => pingModel(apiKey, model)),
  );
  for (const line of results) console.log(line);
}

async function loadPage(url: string): Promise<Document> {
  log(`Fetching page ${url}`);
  const response = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 FocusRead-smoke" },
  });
  log(`Page HTTP ${response.status}`);
  return new JSDOM(await response.text(), { url }).window.document;
}

function logChunk(chunk: ReadingViewChunk): void {
  switch (chunk.type) {
    case "tldr":
      log(`TL;DR • ${chunk.text}`);
      return;
    case "actionItem":
      log(`TODO  ☐ ${chunk.text}`);
      return;
    case "section":
      log(`SECTION ${chunk.title} — ${chunk.summary}`);
      for (const point of chunk.keyPoints) log(`    - ${point}`);
      return;
    case "keyTerm":
      log(`TERM  ${chunk.term}: ${chunk.explanation}`);
  }
}

async function readingView(
  providerId: ProviderId,
  apiKey: string,
  url: string,
  model: string | undefined,
  maxChars: number | undefined,
  raw: boolean,
  locale: Locale,
  simple: boolean,
): Promise<boolean> {
  const document = await loadPage(url);
  const base = createProvider(providerId, {
    fetch: createLoggingFetch(raw),
  });
  const provider: AIProvider = model
    ? {
        ...base,
        generateReadingView: (input, options) =>
          base.generateReadingView(input, { ...options, model }),
      }
    : base;
  log(
    `Provider: ${providerId}, model: ${model ?? PROVIDERS[providerId].defaultModel ?? "(none: pass --model)"}`,
  );

  let failed = false;
  await runReadingView(
    { tabId: 0, locale, readingLevel: simple ? "simple" : "standard" },
    {
      extract: () => Promise.resolve(extractArticle(document)),
      getApiKey: () => Promise.resolve(apiKey),
      provider,
      ...(maxChars === undefined ? {} : { maxInputChars: maxChars }),
      emit: (message) => {
        switch (message.type) {
          case "extracted":
            log(
              `Extracted "${message.title}" (${message.wordCount} words, truncated: ${message.truncated})`,
            );
            break;
          case "chunk":
            logChunk(message.chunk);
            break;
          case "done":
            log("Done");
            break;
          case "error":
            failed = true;
            log(
              `ERROR ${message.code}${message.retryAfterMs === undefined ? "" : ` (retry after ${message.retryAfterMs} ms)`}`,
            );
        }
      },
      onError: (error) => {
        const cause = error instanceof AIProviderError ? error.cause : error;
        if (cause instanceof Error)
          log(`  cause: ${cause.name}: ${cause.message}`);
      },
    },
    new AbortController().signal,
  );
  return !failed;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const keyEnv = API_KEY_ENV[args.providerId];
  const apiKey = process.env[keyEnv];
  if (!apiKey) {
    console.error(`Set ${keyEnv} first.`);
    process.exit(1);
  }

  if (args.listModels) {
    const provider = createProvider(args.providerId, { fetch });
    const result = await provider.listModels(apiKey);
    if (!result.ok) {
      console.error(`ERROR ${result.code}`);
      process.exit(1);
    }
    for (const id of result.models) console.log(id);
    return;
  }
  if (args.ping && args.providerId === "nvidia") {
    await ping(apiKey);
    return;
  }
  if (!args.url) {
    console.error(
      "Usage: bun run smoke <url> [--provider nvidia|groq|gemini|openrouter|anthropic|openai] [--model <id>] [--max-chars <n>] [--locale en|tr] [--raw] [--simple] | --list-models | --ping",
    );
    process.exit(1);
  }
  const ok = await readingView(
    args.providerId,
    apiKey,
    args.url,
    args.model,
    args.maxChars,
    args.raw,
    args.locale,
    args.simple,
  );
  process.exit(ok ? 0 : 1);
}

await main();
