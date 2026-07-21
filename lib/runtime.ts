export type AtlasMode = "replay" | "live" | "hybrid" | "record";

const MODES = new Set<AtlasMode>(["replay", "live", "hybrid", "record"]);

export function atlasMode(): AtlasMode {
  const configured = process.env.ATLAS_MODE as AtlasMode | undefined;
  return configured && MODES.has(configured) ? configured : "replay";
}

export function wantsLiveRuntime() {
  return atlasMode() !== "replay";
}

export function allowsReplayFallback() {
  return atlasMode() === "hybrid";
}

export function hasOpenAIKey() {
  return Boolean(process.env.OPENAI_API_KEY);
}

export function hasGeminiKey() {
  return Boolean(process.env.GEMINI_API_KEY);
}

export function hasReasoningKey() {
  return hasOpenAIKey() || hasGeminiKey();
}

export function repoProofPatchEnabled() {
  return process.env.ATLAS_REPO_PROOFPATCH_ENABLED !== "false";
}

export function supabasePersistenceConfigured() {
  return process.env.ATLAS_STORAGE === "supabase"
    && Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL)
    && Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function publicRuntimeConfiguration() {
  const mode = atlasMode();
  return {
    mode,
    openAIConfigured: hasOpenAIKey(),
    geminiConfigured: hasGeminiKey(),
    reasoningConfigured: hasReasoningKey(),
    codexConfigured: Boolean(process.env.CODEX_API_KEY || process.env.OPENAI_API_KEY),
    repoProofPatchEnabled: repoProofPatchEnabled(),
    storage: supabasePersistenceConfigured() ? "supabase" : "memory",
  };
}
