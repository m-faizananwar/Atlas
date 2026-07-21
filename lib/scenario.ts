import { emit, history } from "@/lib/bus";
import { investigateWithAgent } from "@/lib/agents/investigator";
import { patchWithCodex } from "@/lib/agents/codex";
import { allowsReplayFallback, atlasMode, wantsLiveRuntime } from "@/lib/runtime";
import { recordStage, replayRecording } from "@/lib/recording";
import { verifyCandidatePatch } from "@/lib/verifier";

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const SYNTHETIC_MEMORY_SCOPE = "demo:synthetic:v1";

const replayEvidence = {
  commit: { id: "commit-8d41c2a", source: "commit", classification: "observed", label: "v2 namespace reader", locator: "8d41c2a:src/cache.js" },
  migration: { id: "migration-cache-v2", source: "deploy_event", classification: "observed", label: "cache migration completed before warming", locator: "migration-cache-v2@11:42:08Z" },
  flag: { id: "flag-cache-v2", source: "flag_event", classification: "observed", label: "100% cache_v2 rollout", locator: "cache_v2@11:42:16Z" },
  metric: { id: "metric-checkout-window", source: "metric_window", classification: "observed", label: "latency and error spike", locator: "checkout@11:41:30Z..11:43:00Z" },
  log: { id: "log-cache-miss-01", source: "log", classification: "observed", label: "cold v2 cache miss", locator: "checkout-service/log-cache-miss-01" },
} as const;

const replayInvestigation = {
  title: "Cache namespace mismatch",
  rootCause: {
    statement: "The new reader uses a v2 cache namespace before the migration has warmed it. Cache misses trigger synchronous database reads.",
    confidence: 92,
    evidenceRefs: [replayEvidence.commit, replayEvidence.flag, replayEvidence.metric, replayEvidence.log],
  },
  timeline: [
    { label: "Release v2.8.0", finding: "Commit 8d41c2a deploys the v2 namespace reader.", classification: "observed", evidenceRefs: [replayEvidence.commit] },
    { label: "cache migration", finding: "The migration completes before asynchronous warming.", classification: "observed", evidenceRefs: [replayEvidence.migration] },
    { label: "cache_v2 flag", finding: "The release bot enables cache_v2 for 100% of traffic.", classification: "observed", evidenceRefs: [replayEvidence.flag] },
    { label: "cold cache stampede", finding: "Cold misses fall through to synchronous database reads.", classification: "inferred", evidenceRefs: [replayEvidence.log] },
    { label: "p95 latency", finding: "p95 rises from 240 ms to 842 ms.", classification: "observed", evidenceRefs: [replayEvidence.metric] },
    { label: "checkout failures", finding: "Checkout errors rise from 0.2% to 7.8%.", classification: "observed", evidenceRefs: [replayEvidence.metric] },
  ],
};

function runtimeStatus(runId: string, activeMode: "replay" | "live", provider: "fixture" | "gpt-5.6" | "codex" | "gemini-3.1-pro-preview", message: string) {
  emit(runId, "runtime.status", { requestedMode: atlasMode(), activeMode, provider, message });
}

export async function runDeployment(runId: string) {
  runtimeStatus(runId, "replay", "fixture", "Deterministic synthetic target is active");
  emit(runId, "atlas.voice", { tone: "calm", message: "I’m watching v2.8.0. I’ll preserve every signal while this release moves." });
  emit(runId, "deploy.status", { stage: "Building release", progress: 20 });
  emit(runId, "flight.event", { title: "Release v2.8.0 deployed", detail: "checkout-service · production · commit 8d41c2a", tag: "DEPLOY", tone: "cyan" });
  await delay(650);
  emit(runId, "deploy.status", { stage: "Applying cache migration", progress: 58 });
  emit(runId, "flight.event", { title: "Redis migration completed", detail: "cache key namespace changed · 42k keys", tag: "MIGRATION", tone: "amber" });
  await delay(650);
  emit(runId, "deploy.status", { stage: "Enabling cache_v2", progress: 86 });
  emit(runId, "flight.event", { title: "cache_v2 flag enabled", detail: "100% rollout · actor: release-bot", tag: "FEATURE FLAG", tone: "amber" });
  await delay(900);
  emit(runId, "metrics.tick", { latency: 842, errors: 7.8, health: "DEGRADED" });
  emit(runId, "flight.event", { title: "Checkout latency spike detected", detail: "p95 crossed 800 ms · error rate rising", tag: "ANOMALY", tone: "red" });
  emit(runId, "incident.detected", { title: "INC-2026-0719", summary: "Checkout failure rate is 7.8%", severity: "SEV-1" });
  emit(runId, "atlas.voice", { tone: "pain", message: "I’m hurt: checkout latency is 842 ms and errors reached 7.8%. I need permission to investigate the cause." });
}

async function replayInvestigationEvents(runId: string) {
  await replayRecording(runId, "investigator");
  return;
  /* c8 ignore start -- retained as an emergency inline fallback while recordings are reviewed */
  for (const step of [
    "Reading deployed checkout-service commits",
    "Comparing healthy and degraded metric windows",
    "Checking migration and feature flag chronology",
    "Found correlation: cache_v2 ↔ p95 latency",
  ]) {
    emit(runId, "agent.step", { agent: "Production Investigator", text: step });
    await delay(520);
  }
  emit(runId, "timeline.updated", replayInvestigation);
  /* c8 ignore stop */
}

async function recallSimilarMemory(runId: string) {
  if (process.env.ATLAS_STORAGE !== "supabase") return;
  const timeline = [...history(runId)].reverse().find((event) => event.type === "timeline.updated");
  if (!timeline) return;
  try {
    const [{ findSimilarMemories }, { incidentFingerprint }] = await Promise.all([
      import("@/lib/storage"),
      import("@/lib/storage/projection"),
    ]);
    const fingerprint = incidentFingerprint(timeline.payload);
    const [memory] = await findSimilarMemories(SYNTHETIC_MEMORY_SCOPE, fingerprint, 1);
    if (memory) {
      emit(runId, "memory.recalled", {
        memoryId: memory.id,
        content: memory.content,
        fingerprint: memory.fingerprint,
        createdAt: memory.createdAt,
      });
    }
  } catch {
    // Persistence enrichment never blocks incident handling.
  }
}

export async function runInvestigation(runId: string) {
  emit(runId, "atlas.voice", { tone: "thinking", message: "I’m tracing the pain backward through metrics, flags, migrations, and commits." });
  emit(runId, "agent.started", { agent: "Production Investigator" });
  try {
    if (wantsLiveRuntime()) {
      runtimeStatus(
        runId,
        "live",
        process.env.OPENAI_API_KEY ? "gpt-5.6" : "gemini-3.1-pro-preview",
        process.env.OPENAI_API_KEY
          ? "OpenAI reasoning is reading controlled evidence tools; Gemini fallback is armed"
          : "Gemini 3.1 Pro Preview is reading controlled evidence tools",
      );
      if (atlasMode() === "record") {
        await recordStage(runId, "investigator", async () => {
          const result = await investigateWithAgent(runId);
          emit(runId, "timeline.updated", result);
          return result;
        });
      } else {
        const result = await investigateWithAgent(runId);
        emit(runId, "timeline.updated", result);
      }
    } else {
      await replayInvestigationEvents(runId);
    }
    await recallSimilarMemory(runId);
    emit(runId, "atlas.voice", { tone: "request", message: "I found the injury with evidence-linked confidence. I can explore a safer timeline or prepare a test-backed repair." });
  } catch {
    if (allowsReplayFallback()) {
      runtimeStatus(runId, "replay", "fixture", "Live investigation was unavailable; known-good evidence replay took over");
      emit(runId, "atlas.voice", { tone: "thinking", message: "My live reasoning channel weakened, so I switched to the recorded evidence path without losing the incident." });
      await replayInvestigationEvents(runId);
      await recallSimilarMemory(runId);
      emit(runId, "atlas.voice", { tone: "request", message: "The fallback investigation is complete and every claim remains linked to fixture evidence." });
    } else {
      runtimeStatus(runId, "live", "gpt-5.6", "Live investigation failed; no replay was substituted");
      emit(runId, "atlas.voice", { tone: "pain", message: "My reasoning channels are unavailable. Configure OpenAI or Gemini credentials, or switch ATLAS_MODE to replay or hybrid." });
    }
  }
}

export async function runCounterfactual(runId: string) {
  emit(runId, "agent.started", { agent: "TimeShift" });
  await replayRecording(runId, "timeshift");
  emit(runId, "atlas.voice", { tone: "thinking", message: "In the alternate timeline, keeping cache_v2 off prevents this incident with 87% confidence." });
}

async function replayPatch(runId: string) {
  await replayRecording(runId, "proofpatch");
  const result = await verifyCandidatePatch();
  return {
    ...result,
    diff: "- return cache.get(`checkout:v2:${id}`);\n+ return cache.get(`checkout:v2:${id}`) ?? cache.get(`checkout:${id}`);",
    files: ["src/cache.js"],
    source: "replay" as const,
    summary: "Add a legacy namespace fallback while cache_v2 warms.",
  };
}

export async function runPatch(runId: string) {
  emit(runId, "atlas.voice", { tone: "thinking", message: "My immune response is reproducing the injury with an immutable regression test before preparing a narrow repair." });
  emit(runId, "agent.started", { agent: "ProofPatch" });
  try {
    let result;
    if (wantsLiveRuntime()) {
      runtimeStatus(runId, "live", "codex", "Codex is repairing an isolated fixture workspace");
      result = atlasMode() === "record"
        ? await recordStage(runId, "proofpatch", () => patchWithCodex(runId))
        : await patchWithCodex(runId);
    } else {
      result = await replayPatch(runId);
    }

    emit(runId, "patch.candidate", {
      summary: result.summary,
      diff: result.diff,
      files: result.files,
      source: result.source,
      blastRadius: "low",
    });
    if (result.source === "gemini") {
      runtimeStatus(runId, "live", "gemini-3.1-pro-preview", "Gemini generated the candidate; Atlas independently proved it red → green");
    }
    if (result.source === "replay") {
      emit(runId, "verify.output", { line: result.failedBefore ? "× Incident regression reproduced before remediation" : "! Expected failing test did not fail" });
    }
    await delay(300);
    emit(runId, "verify.output", { line: result.passedAfter ? "✓ Independent sandbox test passes after remediation" : "! Candidate patch failed independent verification" });
    const passed = result.failedBefore && result.passedAfter;
    emit(runId, "verify.result", { passed, tests: [{ name: "serves a legacy checkout record while the v2 namespace is cold", status: passed ? "pass" : "fail" }] });
    if (!passed) {
      emit(runId, "atlas.voice", { tone: "pain", message: "The candidate did not satisfy my proof gate. I will not ask you to deploy it." });
      return;
    }
    emit(runId, "patch.ready", {
      summary: result.summary,
      diff: result.diff,
      files: result.files,
      source: result.source,
      blastRadius: "low",
    });
    emit(runId, "atlas.voice", { tone: "request", message: "I reproduced the injury and proved the repair. My hands are locked until you approve the patched redeploy." });
  } catch {
    if (allowsReplayFallback()) {
      runtimeStatus(runId, "replay", "fixture", "Live Codex remediation was unavailable; verified replay candidate took over");
      const result = await replayPatch(runId);
      emit(runId, "patch.candidate", { summary: result.summary, diff: result.diff, files: result.files, source: result.source, blastRadius: "low" });
      emit(runId, "verify.output", { line: result.failedBefore ? "× Incident regression reproduced before remediation" : "! Expected failing test did not fail" });
      emit(runId, "verify.output", { line: result.passedAfter ? "✓ Independent sandbox test passes after remediation" : "! Candidate patch failed independent verification" });
      const passed = result.failedBefore && result.passedAfter;
      emit(runId, "verify.result", { passed, tests: [{ name: "cache namespace cold-start regression", status: passed ? "pass" : "fail" }] });
      if (passed) {
        emit(runId, "patch.ready", { summary: result.summary, diff: result.diff, files: result.files, source: result.source, blastRadius: "low" });
        emit(runId, "atlas.voice", { tone: "request", message: "Codex was unavailable, but the recorded candidate passed a fresh local proof. You still control deployment." });
      }
    } else {
      runtimeStatus(runId, "live", "codex", "Codex remediation failed; no replay was substituted");
      emit(runId, "verify.result", { passed: false, tests: [] });
      emit(runId, "atlas.voice", { tone: "pain", message: "My repair channel failed. I kept production locked and did not prepare a deployable patch." });
    }
  }
}

export async function runRecovery(runId: string) {
  emit(runId, "deploy.status", { stage: "Applying approved patched redeploy", progress: 45 });
  await delay(700);
  emit(runId, "scenario.recovered", { latency: 198, errors: 0.4 });
  emit(runId, "flight.event", { title: "Patched release is healthy", detail: "p95 198 ms · checkout errors 0.4%", tag: "RECOVERY", tone: "green" });
  emit(runId, "atlas.voice", { tone: "recovered", message: "I’m stable again: latency is 198 ms and checkout errors are 0.4%. I preserved what happened in memory." });
  await delay(500);
  emit(runId, "postmortem.ready", { id: "inc-2026-0719", title: "Cache namespace rollout caused a cold-cache stampede" });
  if (process.env.ATLAS_STORAGE === "supabase") {
    await import("@/lib/storage")
      .then(({ flushAtlasPersistence }) => flushAtlasPersistence(runId))
      .catch(() => undefined);
  }
}
