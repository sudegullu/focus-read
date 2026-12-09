import {
  type AIProvider,
  contextTokensFor,
  inputBudget,
  modelFor,
  PROVIDERS,
  type Settings,
} from "@focusread/core";
import { createProvider } from "@focusread/core/providers";

export interface GenerationSetup {
  provider: AIProvider;
  /** The model the user chose; `undefined` means the provider default. */
  model: string | undefined;
  /** The model that will actually run: the chosen one, else the provider default. */
  resolvedModel: string | undefined;
  /** Most article characters to send: the user's choice, capped by the model's context. */
  maxInputChars: number;
  /** True when the provider has no default model, so the user must choose one. */
  modelRequired: boolean;
}

/** What every AI request needs from the current settings: provider, model and input budget. */
export function resolveGeneration(settings: Settings): GenerationSetup {
  const provider = createProvider(settings.providerId, {
    fetch: (input, init) => fetch(input, init),
  });
  const model = settings.models[settings.providerId];
  const resolvedModel = modelFor(settings, settings.providerId);
  const budget = inputBudget(
    settings.inputLength,
    resolvedModel === undefined
      ? undefined
      : contextTokensFor(settings, settings.providerId, resolvedModel),
  );
  return {
    provider,
    model,
    resolvedModel,
    maxInputChars: budget.chars,
    modelRequired: PROVIDERS[settings.providerId].defaultModel === undefined,
  };
}
