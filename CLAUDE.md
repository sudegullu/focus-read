# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Project

A browser extension (Chrome first, then Edge/Firefox) plus a marketing/docs website that makes written content easier to read for people with ADHD. Users install the extension, add their own AI API key (BYOK), and the extension turns the current page into an ADHD-friendly reading view: TL;DR, chunked sections, action items, key terms, and focus aids.

Working name: **FocusRead** (rename freely; keep it in one constant).

### Product principles

- **On-demand by default.** Nothing is sent to an AI provider unless the user triggers it (button, shortcut) or has explicitly allow-listed the site.
- **Local first.** Anything that can be done without AI (typography, chunking, focus mode, reading ruler, reading time) is done locally, instantly, for free.
- **Privacy is a feature.** No backend in the MVP. Page content and API keys never touch our servers.
- **Calm UI.** Few choices on screen, no flashing, no surprise motion. Respect `prefers-reduced-motion`.

### MVP scope

In scope:

- Web articles/pages (extracted with `@mozilla/readability`)
- Side panel reading view with streamed AI output
- Settings: provider selection, API key entry and validation, reading preferences
- Local reading transforms (see "Features")
- Per-site "always apply" allow-list

Out of scope for MVP (do not build unless asked):

- PDFs (phase 2, requires a custom `pdf.js` viewer)
- Google Docs (phase 3, requires Docs API/OAuth; DOM scraping is unreliable because Docs renders to canvas)
- User accounts, sync, payments, any backend

## Tech stack

| Area                      | Choice                                                                                                                                                                                                                                                                    |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime / package manager | Bun (workspaces)                                                                                                                                                                                                                                                          |
| Extension framework       | WXT (Manifest V3)                                                                                                                                                                                                                                                         |
| UI                        | React, TypeScript (strict), Tailwind CSS, shadcn/ui                                                                                                                                                                                                                       |
| Extension UI surface      | `chrome.sidePanel` for the reading view; content script with Shadow DOM for in-page overlays                                                                                                                                                                              |
| Content extraction        | `@mozilla/readability`                                                                                                                                                                                                                                                    |
| Validation                | Zod                                                                                                                                                                                                                                                                       |
| AI                        | Provider adapters behind a single interface: NVIDIA NIM, Groq and OpenRouter (free tiers, OpenAI-compatible), Google Gemini (free tier, own adapter), Anthropic Claude (official `@anthropic-ai/sdk`), OpenAI. Chrome built-in Summarizer API as optional no-key fallback |
| Website                   | Astro (landing, docs, privacy policy)                                                                                                                                                                                                                                     |
| Unit/integration tests    | Vitest (jsdom for extraction tests only; rest of core runs in plain Node)                                                                                                                                                                                                 |
| E2E tests                 | Playwright (loading the built extension)                                                                                                                                                                                                                                  |
| Lint/format               | ESLint (flat config, typescript-eslint) + Prettier                                                                                                                                                                                                                        |

## Repository structure

```
apps/
  extension/        WXT project: entrypoints only, thin glue code
    entrypoints/
      background.ts       service worker: AI calls, messaging, storage access
      extract.ts          unlisted script injected on demand; returns extracted article
      content.ts          in-page overlays (Shadow DOM)
      sidepanel/          React reading view
      options/            React settings page
  web/              Astro site
packages/
  core/             framework-free TypeScript: the product logic
    extraction/       readability wrapper, text cleanup
    transforms/       pure local transforms (chunking, emphasis, reading time)
    ai/
      providers/      one adapter per provider
      prompts/        prompt builders, versioned
      schemas/        Zod schemas for AI output
    settings/         settings schema + defaults
    i18n/             typed dictionaries (en, tr) + framework-free `t()`
  ui/               shared React components (used by extension + web)
```

### Architecture rules

- `packages/core` must not import from `chrome.*`, WXT, React, or the DOM globals except through injected adapters. It must be testable in plain Node/Bun.
- Extension entrypoints stay thin: they wire browser APIs to `core`.
- Browser APIs (storage, messaging, tabs) are accessed through small wrapper modules so they can be mocked.
- All AI providers implement one interface; no provider-specific logic outside its adapter.
- All cross-context messages (content ↔ background ↔ side panel) are typed with a discriminated union and validated with Zod at the boundary.
- No magic numbers: limits (max input chars, chunk size, timeouts) live in a constants module.

### AI provider interface

```ts
export interface AIProvider {
  readonly id: ProviderId;
  validateKey(key: string, signal?: AbortSignal): Promise<KeyValidationResult>;
  generateReadingView(
    input: ReadingViewInput,
    options: GenerationOptions,
  ): AsyncIterable<ReadingViewChunk>;
}
```

- Calls run in the background service worker only, never in content scripts.
- Always support `AbortSignal` (user closes the panel → cancel the request).
- Anthropic browser calls need the `anthropic-dangerous-direct-browser-access: true` header.
- NVIDIA NIM (`https://integrate.api.nvidia.com/v1`) is OpenAI-compatible: implement a shared OpenAI-compatible base and keep NVIDIA- and OpenAI-specific bits (base URL, default model, error quirks) in their own adapters. Free tier is rate-limited (~40 req/min), so `rate_limited` handling must be solid from day one.
- Map provider errors to a shared error type: `invalid_key`, `rate_limited`, `quota_exceeded`, `input_too_long`, `model_unavailable`, `invalid_output`, `timeout`, `network`, `unknown`.
- Truncate or chunk input to a configured max length before sending; tell the user when content was truncated.

### AI output schema (contract)

The AI streams **JSON Lines**: one complete JSON object per line, each a discriminated `ReadingViewChunk` (`tldr`, `section`, `actionItem`, `keyTerm`, `meta`). Each line is validated with Zod and rendered as soon as it completes. Malformed lines are skipped; if a required part (TL;DR) is missing → one retry, then graceful error. The chunks assemble into:

```ts
ReadingView = {
  tldr: string[];               // 1–3 bullets
  sections: { title: string; summary: string; keyPoints: string[] }[];
  actionItems: string[];        // tasks/instructions found in the text
  keyTerms: { term: string; explanation: string }[];
  readingLevel: "simple" | "standard";
}
```

Prompts are versioned (`prompts/v1.ts`, ...) and the version is stored with any cached result.

## Features

Local (no AI):

- Font, size, line height, letter spacing, max line width
- Bold word beginnings ("focus emphasis"; do not call it "Bionic Reading", that is a trademark)
- Paragraph chunking
- Reading ruler and focus mode (dim everything except the current block)
- Estimated reading time and progress bar

AI:

- TL;DR, section summaries, action-item checklist, key-term explanations
- "Explain more simply" regeneration

## Security and privacy

- Permissions: `activeTab`, `storage`, `sidePanel`, `scripting`. Do not add `<all_urls>` host permissions; for allow-listed sites request optional host permissions at runtime. Provider API origins (e.g. `https://integrate.api.nvidia.com/*`) are declared as `optional_host_permissions` and requested when the user selects that provider.
- API keys live in `chrome.storage.local` only. Never `sync`, never logged, never sent anywhere except the chosen provider. Be honest in the UI: local storage is not an encrypted vault.
- Never log page content or AI output. Error reports, if ever added, must be scrubbed.
- Render AI output as text through React; never use `dangerouslySetInnerHTML` with model output.
- Content scripts must not leak data to the page's JavaScript context.
- Strict CSP for extension pages; no remote code.
- The website must publish a privacy policy (required by the Chrome Web Store).

## Accessibility

- WCAG 2.2 AA minimum for all extension UI and the website.
- Full keyboard navigation and visible focus; shortcuts configurable via `commands`.
- Semantic HTML and correct ARIA on custom controls.
- Respect `prefers-reduced-motion` and `prefers-color-scheme`.
- Every async view has loading (skeleton), empty, and error states.

## Commands

```bash
bun install                          # install all workspaces
bun run --filter extension dev       # WXT dev build with HMR (Chrome)
bun run --filter extension build     # production build
bun run --filter extension zip       # store-ready zip
bun run --filter web dev             # website dev server (added in Phase 5)
bun run test                         # unit tests (Vitest; not `bun test`, which is Bun's own runner)
bun run test:e2e                     # Playwright with built extension (added in Phase 6)
bun run lint && bun run typecheck    # must pass before committing
```

Keep these scripts in sync with `package.json` if they change.

## Testing

- `packages/core`: unit tests for every transform, prompt builder, schema, and provider adapter (with mocked `fetch`).
- Provider adapters: test error mapping, streaming parsing, abort handling.
- E2E: open a fixture article, trigger the reading view with a mocked provider, assert TL;DR renders and settings persist.
- Test behavior, not implementation details.

## Conventions

- TypeScript strict mode; no `any`; prefer `unknown` + narrowing.
- Small, pure functions in `core`; side effects at the edges.
- Named exports only.
- Conventional Commits (`feat:`, `fix:`, `refactor:`, ...).
- User-facing strings go through an i18n module (Turkish and English from day one).
  - Custom typed module in `packages/core/i18n` (not `chrome.i18n`), because users can switch language in settings at runtime. Default = browser language, fallback `en`. `tr` dictionary is typed against `en` so a missing key fails typecheck.
  - React access via a hook in `packages/ui`. Core code returns codes (e.g. error codes), never translated text.
  - `chrome.i18n` (`_locales/`) is used only for manifest fields (name, description) and the store listing.
- No placeholder code, no TODOs left in committed code unless explicitly requested.

## Roadmap

1. Spike: WXT setup, readability extraction, NVIDIA NIM provider, streamed TL;DR in side panel
2. Settings: provider choice, key entry/validation, preferences
3. Local reading transforms
4. Prompt + structured output, tested with real ADHD users
5. Website + privacy policy
6. Chrome Web Store submission
7. Phase 2: PDF support
8. Phase 3: Google Docs support

## Working with Claude

- Before implementing a feature: state the plan, touched modules, and edge cases, then implement.
- Keep changes scoped to the current roadmap phase; flag anything that drifts toward out-of-scope items.
- When adding a dependency, explain why and check bundle size impact on the extension.
