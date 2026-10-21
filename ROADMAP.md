# FocusRead Roadmap

Working plan derived from `CLAUDE.md`. Each phase ends with a shippable, tested increment.
Check items off as they land. Do not start a phase before the previous phase's exit criteria pass.

Legend: **[core]** `packages/core` · **[ext]** `apps/extension` · **[ui]** `packages/ui` · **[web]** `apps/web`

---

## Phase 0 — Bootstrap (½–1 day)

Goal: empty but fully wired monorepo. Every command in `CLAUDE.md` runs green.

- [x] `git init`, `.gitignore`, `.editorconfig`, rename `claude.md` → `CLAUDE.md` (case matters on Linux CI)
- [x] Root `package.json` with Bun workspaces: `apps/*`, `packages/*`
- [x] Shared `tsconfig.base.json` (strict, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`)
- [x] Lint/format: **ESLint** (flat config + typescript-eslint, react-hooks, jsx-a11y) + **Prettier** (`eslint-config-prettier` to avoid rule overlap)
- [x] `packages/core` skeleton + Vitest; one trivial test passes under `bun run test`
- [x] `apps/extension`: `bunx wxt init` (React template), Tailwind, shadcn/ui init
- [x] `packages/ui` skeleton, consumed by extension
- [x] Root scripts: `lint`, `format`, `typecheck`, `test` (`test:e2e` lands in Phase 6, `web` in Phase 5)
- [x] `core/constants.ts` (max input chars, timeouts, chunk size) — the single home for limits
- [x] `core/brand.ts` with `PRODUCT_NAME = "FocusRead"`
- [x] CI (GitHub Actions): install → lint → typecheck → unit tests → extension build

**Exit:** `bun install && bun run lint && bun run typecheck && bun run test && bun run --filter extension build` all pass; unpacked build loads in Chrome with an empty side panel.

---

## Phase 1 — Spike: page → streamed TL;DR (3–5 days)

Goal: prove the riskiest path end-to-end with one provider. Ugly UI is fine; architecture is not.

### 1a. Messaging + browser wrappers

- [x] [core] `messages.ts`: discriminated union + Zod schemas for all cross-context messages
- [x] [ext] Thin wrappers: `storage`, `tabs`, `runtime` (mockable)
- [x] [ext] Streaming over `chrome.runtime.Port` (side panel ↔ background). Port also keeps the MV3 service worker alive during long generations
- [x] Port disconnect → `AbortController.abort()` on in-flight request

### 1b. Extraction

- [x] [core] `extraction/`: wrapper over `@mozilla/readability` taking an injected `Document`; text cleanup; returns `{ title, text, wordCount, lang }`
- [x] [ext] `extract.ts` (WXT unlisted script, not a content script, so nothing is announced to the page): injected on demand via `scripting.executeScript` (activeTab)
- [x] [core] Truncation to `MAX_INPUT_CHARS` with `truncated: boolean` flag surfaced to UI
- [x] Tests with fixture HTML under **jsdom** (per-file environment, only extraction tests), including "no article found" case

### 1c. One provider

- [x] [core] `AIProvider` interface, `AIProviderError` with shared codes (`invalid_key`, `rate_limited`, `quota_exceeded`, `input_too_long`, `invalid_output`, `network`, `unknown`)
- [x] [core] SSE parser as a standalone pure module (reused by every provider)
- [x] [core] `openai-compatible` base: request builder, stream delta parsing, error mapping
- [x] [core] **NVIDIA NIM** adapter on top of it (free key from build.nvidia.com, base `https://integrate.api.nvidia.com/v1`, default model in constants, abort support)
- [x] [core] `validateKey` via a minimal 1-token completion (do not rely on `/v1/models` — may not require auth)
- [x] [core] `rate_limited` mapping honours `Retry-After`; UI shows wait time (free tier ~40 req/min)
- [x] [ext] `optional_host_permissions: ["https://integrate.api.nvidia.com/*"]`, requested when user saves the key (avoids CORS issues, no `<all_urls>`)
- [x] [core] `prompts/v1.ts` — TL;DR only, as JSON Lines (one bullet per line)
- [x] [core] JSON Lines parser + `tldr` chunk schema; no TL;DR → one retry → `invalid_output` (pulled forward from Phase 4)
- [x] [core] Idle timeout on streams (`AI_IDLE_TIMEOUT_MS`) → `network`
- [x] Tests: mocked `fetch` for streaming parse, each error mapping, abort mid-stream

### 1d. Side panel

- [x] [ext] Action click opens side panel via `action.onClicked` + `sidePanel.open()` (guarantees the activeTab grant)
- [x] [ext] "Make readable" button → extract → stream TL;DR into panel
- [x] States: idle, loading skeleton, streaming, done, error, "no readable content", truncated notice
- [x] Temporary key entry in the side panel (`storage.local`, requests host permission on save), replaced in Phase 2
- [x] [core] `i18n/` with EN + TR dictionaries, browser-language detection; [ui] `I18nProvider` + `useT()` (runtime switch still Phase 2)

### 1e. Pulled forward: sections + output language

- [x] [core] `section` chunk (title, summary, key points), prompt v2 (TL;DR first, then sections in article order)
- [x] [core] All generated text in the UI language (panel sends its locale), not the article language
- [x] [ext] Sections stream into the panel under the TL;DR

### Spike risks to verify early (day 1)

- [ ] NVIDIA endpoint reachable from service worker with optional host permission; streaming works; which free models give good JSON
- [ ] `activeTab` grant when the action opens the side panel (mitigated by design: `action.onClicked` + `sidePanel.open()`; confirm manually)
- [ ] Service worker lifetime across a 30–60 s stream
- [ ] Readability quality on 10 real sites (news, blog, docs, Medium, Wikipedia)

**Exit:** on a real article, clicking the action streams a TL;DR into the side panel; closing the panel cancels the request (verified in network tab); unit tests cover extraction, SSE parser, adapter error mapping.

---

## Phase 2 — Settings & providers (1 week)

- [x] [core] `settings/`: Zod schema + defaults, versioned; each corrupt field falls back on its own
- [x] [core] Groq adapter (reuses `openai-compatible` base, free tier)
- [x] [core] Anthropic adapter via official SDK (`dangerouslyAllowBrowser`, server-side refusal fallbacks, `refused` error); +320 kB, background bundle only
- [x] [core] OpenRouter adapter (free `:free` models; key check via `/key`, no tokens)
- [x] [core] `listModels` on every adapter; settings can load the provider's live model list
- [x] [core] Provider catalog (metadata, UI-safe) split from adapters (`@focusread/core/providers`, background only)
- [x] [core] OpenAI adapter (reuses `openai-compatible` base) and Gemini adapter; no verified default models, so users pick from the live list (`no_model` prompts them)
- [ ] [core] Chrome built-in Summarizer fallback → postponed: no Turkish output (en/ja/es/de/fr only), needs >4 GB VRAM or 16 GB RAM + 22 GB disk; revisit when Turkish ships
- [x] [ext] Options page: provider select, key entry, "Save and test" (`validateKey` in background), remove key; side panel links to it
- [x] Honest storage copy: "stored locally on this device, not encrypted"
- [x] [core] `i18n/`: typed `en`/`tr` dictionaries (`tr` typed against `en`), `t(locale, key, params)`, browser-language detection with `en` fallback
- [x] [ui] `useT()` hook; language switch in settings applies live to side panel + options (via storage change event)
- [x] [ext] `_locales/` (EN/TR) for manifest name, description and shortcut labels
- [x] Model choice per provider (NVIDIA retires models without notice: `meta/llama-3.3-70b-instruct` hit end of life 2026-08-26). Curated list + "custom model id"; `model_unavailable` error links to it
- [x] Reading preferences stored (done in Phase 3)
- [x] Per-site allow-list: panel toggle requests one site's permission; auto-generates while the panel is open; managed in settings (removing also revokes)
- [x] Shortcuts: Alt+Shift+R opens the panel, Alt+Shift+M opens it and makes the page readable; settings shows keys and links to Chrome's shortcut page

**Exit:** user can switch providers, validate keys, and every provider passes the shared adapter tests.

---

## Phase 3 — Local reading transforms (1 week)

All pure functions in `core/transforms`, rendered by the side panel. Zero network.

- [x] Typography: font (system stacks, no web fonts), size, line height, letter spacing, max line width; settings with live preview
- [x] Focus emphasis (bold word beginnings) — never called "Bionic Reading"; off by default
- [x] Paragraph chunking at sentence boundaries (`Intl.Segmenter`, locale-aware)
- [x] Reading time + progress bar
- [x] Reading ruler and focus mode: on-demand 2.6 kB page script, closed Shadow DOM, clicks pass through, Esc turns it off
- [x] `prefers-reduced-motion` / `prefers-color-scheme` respected (no animations in overlays; light/dark tokens)
- [x] Local view works with **no API key configured**: extraction runs first, the AI summary is an addition

**Exit:** reading view is useful without any provider; transforms have unit tests.

---

## Phase 4 — Full structured output (1–2 weeks incl. user testing)

- [x] [core] Chunk schemas for the full contract: tldr, actionItem, section, keyTerm (readingLevel comes from the request)
- [x] [core] `prompts/v3.ts` producing the full reading view in reading order; "simple" level for "Explain more simply"
- [x] [core] JSON stream parser (done in Phase 1–2; accepts any complete object)
- [x] Invalid output → one retry → graceful error (no retry once anything was shown)
- [x] UI: TL;DR, action-item checklist, sections, key terms, "Explain more simply" / back to normal
- [x] Saved summaries in `storage.local`: key = SHA-256 of provider, model, prompt version, language, level and input text; 50 entries / ~1 MB / 30 days, LRU; ticks saved; "Summarize again" bypasses; switch + delete in settings
- [x] Context-aware input size: per-model context windows (curated + learned from live model lists), "Long articles" setting (12k/30k/60k/120k chars) capped by the model; panel shows the share sent
- [x] Summary size grows with the article (output plan: ~1 section per 350 words, 3–20; answer limit up to 16k tokens); prompt v4
- [x] Very long articles: "Summarize the rest" continues from where the last part stopped; parts stack below, each saved separately
- [x] Reader page: "Open in a separate page" shows the reading view in its own tab (snapshot in storage.session, last 10, source link)
- [x] Original article text collapsible in panel and reader page (remembered in settings)
- [ ] Test with 5+ ADHD users; collect feedback on length, tone, layout

**Exit:** full reading view on 10 fixture articles; schema tests pass; user feedback recorded.

---

## Phase 5 — Website + privacy policy (3–5 days)

- [ ] [web] Astro: landing, install guide, BYOK how-to per provider, FAQ
- [ ] Privacy policy (no backend, no telemetry, keys local, content goes only to chosen provider; saved summaries and ticks stay in this browser, can be turned off and deleted; per-provider data-use notes for Gemini/OpenRouter free tiers)
- [ ] EN + TR; WCAG 2.2 AA check

## Phase 6 — Hardening & Chrome Web Store (1 week)

- [ ] E2E (Playwright): fixture article → mocked provider → TL;DR renders; settings persist
- [ ] Accessibility audit (keyboard-only pass, screen reader pass, contrast)
- [ ] Strict CSP, permission review (no `<all_urls>`), bundle size check
- [ ] Store assets: icons, screenshots, description, permission justifications
- [ ] `bun run --filter extension zip` → submit

## Later

- Edge / Firefox builds (WXT targets)
- Phase 7: PDF via custom `pdf.js` viewer
- Phase 8: Google Docs via Docs API

---

## Open decisions

| Decision                               | Recommendation                                                                                    | When    |
| -------------------------------------- | ------------------------------------------------------------------------------------------------- | ------- |
| Lint/format                            | ESLint + Prettier ✅ decided                                                                      | Phase 0 |
| First provider                         | NVIDIA NIM (free) ✅ decided                                                                      | Phase 1 |
| Streaming format for structured output | JSON Lines ✅ decided                                                                             | Phase 4 |
| i18n                                   | Custom typed module in core (runtime language switch) ✅ decided; `chrome.i18n` only for manifest | Phase 2 |
| DOM for extraction tests               | jsdom ✅ decided                                                                                  | Phase 1 |
