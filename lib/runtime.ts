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

export function repoProofPatchEnabled() {
  return process.env.ATLAS_REPO_PROOFPATCH_ENABLED !== "false";
}

export function publicRuntimeConfiguration() {
  const mode = atlasMode();
  return {
    mode,
    openAIConfigured: hasOpenAIKey(),
    codexConfigured: Boolean(process.env.CODEX_API_KEY || process.env.OPENAI_API_KEY),
    repoProofPatchEnabled: repoProofPatchEnabled(),
    storage: process.env.ATLAS_STORAGE === "supabase" ? "supabase" : "memory",
  };
}
