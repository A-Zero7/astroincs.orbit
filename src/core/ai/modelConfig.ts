/**
 * Centralized Gemini Model Configuration
 * Single source of truth for primary/fallback model IDs and streaming timeouts.
 */

export interface GeminiModelConfiguration {
  readonly primaryModel: string;
  readonly fallbackModels: readonly string[];
  readonly maxOutputTokens: number;
  readonly firstTokenTimeoutMs: number;
  readonly idleChunkTimeoutMs: number;
}

const DEFAULT_PRIMARY_MODEL = "gemini-4-hydrogen";
const DEFAULT_FALLBACK_MODELS: readonly string[] = ["gemini-3.8-flash", "gemini-3.5-flash-lite"];

const DEPRECATED_MODEL_PREFIXES = [
  "gemini-1.0",
  "gemini-1.5",
  "gemini-2.0",
  "gemini-2.5",
];

function isDeprecatedModelId(modelId: string): boolean {
  const lower = modelId.trim().toLowerCase();
  return DEPRECATED_MODEL_PREFIXES.some((prefix) => lower.startsWith(prefix));
}

function resolvePrimaryModel(): string {
  const envVal = import.meta.env?.VITE_GEMINI_PRIMARY_MODEL;
  if (typeof envVal === "string") {
    const trimmed = envVal.trim();
    if (trimmed && !isDeprecatedModelId(trimmed)) {
      return trimmed;
    }
  }
  return DEFAULT_PRIMARY_MODEL;
}

function resolveFallbackModels(): readonly string[] {
  const envVal = import.meta.env?.VITE_GEMINI_FALLBACK_MODELS;
  if (typeof envVal === "string" && envVal.trim().length > 0) {
    const parsed = envVal
      .split(",")
      .map((item) => item.trim())
      .filter((item) => item.length > 0 && !isDeprecatedModelId(item));
    if (parsed.length > 0) {
      return parsed;
    }
  }
  return DEFAULT_FALLBACK_MODELS;
}

export const GEMINI_MODEL_CONFIG: GeminiModelConfiguration = {
  primaryModel: resolvePrimaryModel(),
  fallbackModels: resolveFallbackModels(),
  maxOutputTokens: 16_384,
  firstTokenTimeoutMs: 20_000,
  idleChunkTimeoutMs: 15_000,
};

/**
 * Returns deduplicated candidate Gemini model IDs in priority order.
 */
export function getGeminiModelCandidates(): string[] {
  const candidates = [
    GEMINI_MODEL_CONFIG.primaryModel,
    ...GEMINI_MODEL_CONFIG.fallbackModels,
  ];
  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const model of candidates) {
    const trimmed = model.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      ordered.push(trimmed);
    }
  }
  return ordered;
}
