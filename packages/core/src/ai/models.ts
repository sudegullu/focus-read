import type { ModelInfo } from "./types";

/** De-duplicates by id (keeping the first context size seen) and sorts by id. */
export function uniqueSortedModels(models: readonly ModelInfo[]): ModelInfo[] {
  const byId = new Map<string, ModelInfo>();
  for (const model of models) {
    if (!byId.has(model.id)) byId.set(model.id, model);
  }
  return [...byId.values()].sort((a, b) => a.id.localeCompare(b.id));
}

/** A model entry, with the context size only when the provider reported a usable one. */
export function modelInfo(
  id: string,
  contextTokens: number | null | undefined,
): ModelInfo {
  return typeof contextTokens === "number" && contextTokens > 0
    ? { id, contextTokens }
    : { id };
}
