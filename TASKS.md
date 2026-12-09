# TASKS: "Ask this page"

Baseline before work: 29 test files, 197 tests, typecheck and lint green (branch `feat/ask-this-page` from `c0e9ee9`).

| Id  | Wave | Goal                                                            | Owns (files)                                                                                                                                                                                                         | Depends | Agent          | Size / budget    | Actual           | Status |
| --- | ---- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | -------------- | ---------------- | ---------------- | ------ |
| T0  | 0    | Shared contract: constants, answer chunk schema, ask messages   | `packages/core/src/constants.ts`, `constants.test.ts`, `ai/schemas/answerChunk.ts`, `ai/schemas/answerChunk.test.ts`, `messaging/messages.ts`, `messaging/messages.test.ts` (new)                                    | none    | chef-cook-hard | Foundation / 60k | 83k (+39%, over) | done   |
| T1  | 1    | Retrieval: passages, tokenizer, stopwords, BM25, selection      | `packages/core/src/retrieval/*` (new folder, incl. tests)                                                                                                                                                            | T0      | chef-cook-hard | M / 120k         | 131k (+9%)       | done   |
| T2  | 1    | AI: `answerQuestion` on providers, prompt qa-v1, `streamAnswer` | `ai/types.ts`, `ai/answer.ts`(+test), `ai/prompts/qaV1.ts`(+test), `ai/providers/openaiCompatible.ts`, `anthropic.ts`, `gemini.ts`, and every provider test file + `session/runReadingView.test.ts` (fake providers) | T0      | chef-cook-hard | M / 120k         | 131k (+10%)      | done   |
| T3  | 2    | Session + background wiring + core exports                      | `session/runAnswer.ts`(+test), `packages/core/src/index.ts`, `apps/extension/lib/generationSetup.ts` (new), `lib/readingViewPort.ts`, `lib/askPort.ts` (new), `entrypoints/background.ts`                            | T1, T2  | chef-cook-hard | M / 120k         | 114k             | done   |
| T4  | 3    | UI: hook, Ask section, i18n, mount in ReadingView               | `apps/extension/hooks/useAsk.ts`, `components/AskSection.tsx`, `components/ReadingView.tsx`, `packages/core/src/i18n/en.ts`, `i18n/tr.ts`                                                                            | T3      | chef-cook-hard | M / 120k         | 117k             | done   |

All paths under `packages/core/src/` unless they start with `apps/`.

File ownership check: every file above appears in exactly one row.

## Acceptance criteria

- **T0**: constants, schemas and types exactly as in ARCHITECTURE.md "Contracts"; unit tests for the edge cases listed there (question trim/length, source id validation, `sources` default); `bun run test` and `bun run --filter @focusread/core typecheck` pass.
- **T1**: functions exactly as specified; tests for every invariant and example in ARCHITECTURE.md "Retrieval"; a BM25 test where the passage containing the query terms ranks first, and one where a Turkish query without Turkish characters (`"ogrenci"`) finds `"öğrenciler"`; `bun run test` passes; no imports outside `packages/core/src` except zod (none needed).
- **T2**: `AIProvider.answerQuestion` implemented in all adapters; prompt tests (escaping, ids, language, partial note, simple rule); `streamAnswer` tests (source filtering + dedupe, line cap, notFound rules, retry then `invalid_output`, no retry after yield, `maxOutputTokens = QA_OUTPUT_TOKENS`); at least one adapter test per base (openaiCompatible, anthropic, gemini) streaming an answer from mocked `fetch`; full `bun run test` and core typecheck pass.
- **T3**: `runAnswer` tests for each branch (no_key, no_model, no_content, whole-article vs partial, sources emitted before chunks, errors mapped, nothing after abort); new exports in core `index.ts`; extension typecheck and build pass; `readingViewPort.ts` behaves as before.
- **T4**: UI as specified; en/tr keys (tr typed against en); `bun run typecheck`, `bun run lint`, `bun run --filter extension build` pass.

## Final review

- `bun run test`: 39 files, 430 tests pass (baseline 197). `bun run typecheck`, `bun run lint`, `bun run --filter extension build` (935 kB) pass.
- Graph audit: 0 cycles, 0 forbidden imports (core → apps/ui, retrieval → ai/messaging). The 22 "orphans" are false positives: graphify does not resolve the `@/` alias or WXT's convention-based entrypoints; `AskSection`, `useAsk` and `askPort` are imported (checked with grep).
- Not verified: a real run in Chrome with a live provider key.
