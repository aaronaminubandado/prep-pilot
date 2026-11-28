export type LlmProvider = "google" | "anthropic" | "openai";

export type ModelRef = {
  provider: LlmProvider;
  modelId: string;
};

export type LlmModelRef = ModelRef;

function parseModel(value: string | undefined, fallback: string): ModelRef {
  const raw = value?.trim() || fallback;
  const [provider, ...rest] = raw.split(":");
  const modelId = rest.join(":");
  if (
    (provider !== "google" &&
      provider !== "anthropic" &&
      provider !== "openai") ||
    !modelId
  ) {
    throw new Error(
      `Invalid LLM model setting "${raw}". Expected provider:model-id.`,
    );
  }
  return { provider, modelId };
}

export function getStrongModel(): ModelRef {
  return parseModel(process.env.LLM_MODEL_STRONG, "google:gemini-3.5-flash");
}

export function getLightModel(): ModelRef {
  return parseModel(
    process.env.LLM_MODEL_LIGHT,
    "google:gemini-3.5-flash-lite",
  );
}

/** Convenience accessors used by llm/index.ts */
export function LLM_MODEL_STRONG(): ModelRef {
  return getStrongModel();
}

export function LLM_MODEL_LIGHT(): ModelRef {
  return getLightModel();
}

export function isLlmMock(): boolean {
  const value = process.env.LLM_MOCK;
  return value === undefined || value === "1" || value === "true";
}
