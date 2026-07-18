import { emit } from "@/lib/bus";
import { verifyCandidatePatch } from "@/lib/verifier";

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function runDeployment(runId: string) {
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

export async function runInvestigation(runId: string) {
  emit(runId, "atlas.voice", { tone: "thinking", message: "I’m tracing the pain backward through metrics, flags, migrations, and commits." });
  emit(runId, "agent.started", { agent: "Production Investigator" });
  for (const step of [
    "Reading 14 commits from checkout-service",
    "Comparing healthy and degraded metric windows",
    "Checking migration and feature flag chronology",
    "Found correlation: cache_v2 ↔ p95 latency"
  ]) { emit(runId, "agent.step", { agent: "Production Investigator", text: step }); await delay(720); }
  emit(runId, "timeline.updated", { rootCause: "The new reader uses a v2 cache namespace before the migration has warmed it. Cache misses trigger synchronous database reads.", confidence: 92 });
  emit(runId, "atlas.voice", { tone: "request", message: "I found the injury with 92% confidence. I can explore a safer timeline or prepare a test-backed repair." });
}

export async function runCounterfactual(runId: string) {
  emit(runId, "agent.started", { agent: "TimeShift" });
  await delay(550);
  emit(runId, "counterfactual.result", { verdict: "prevented", confidence: 87, detail: "If cache_v2 had remained disabled, the legacy reader would have served warm keys: p95 198 ms, checkout errors 0.4%." });
  emit(runId, "atlas.voice", { tone: "thinking", message: "In the alternate timeline, keeping cache_v2 off prevents this incident with 87% confidence." });
}

export async function runPatch(runId: string) {
  emit(runId, "atlas.voice", { tone: "thinking", message: "My immune response is preparing a narrow repair and a test that reproduces the injury." });
  emit(runId, "agent.started", { agent: "ProofPatch" });
  for (const text of ["Confining change to cache namespace fallback", "Writing incident-derived regression test", "Preparing sandbox verification"]) { emit(runId, "codex.progress", { text }); await delay(620); }
  emit(runId, "patch.ready", { summary: "Add a legacy namespace fallback while cache_v2 warms, plus a regression test.", diff: "- return `checkout:v2:${id}`\n+ return cache.get(`checkout:v2:${id}`) ?? cache.get(`checkout:${id}`)", files: ["src/cache/namespace.ts", "src/cache/namespace.test.ts"] });
  const result = await verifyCandidatePatch();
  emit(runId, "verify.output", { line: result.failedBefore ? "× cache namespace fallback is absent (real fixture failure)" : "! Expected failing test did not fail" });
  await delay(450);
  emit(runId, "verify.output", { line: result.passedAfter ? "✓ cache namespace fallback protects a cold v2 cache (real sandbox pass)" : "! Candidate patch did not pass the fixture test" });
  emit(runId, "verify.result", { passed: result.failedBefore && result.passedAfter, tests: 1 });
  emit(runId, "atlas.voice", { tone: "request", message: "I reproduced the injury and proved the repair. My hands are locked until you approve the patched redeploy." });
}

export async function runRecovery(runId: string) {
  emit(runId, "deploy.status", { stage: "Applying approved patched redeploy", progress: 45 });
  await delay(700);
  emit(runId, "scenario.recovered", { latency: 198, errors: 0.4 });
  emit(runId, "flight.event", { title: "Patched release is healthy", detail: "p95 198 ms · checkout errors 0.4%", tag: "RECOVERY", tone: "green" });
  emit(runId, "atlas.voice", { tone: "recovered", message: "I’m stable again: latency is 198 ms and checkout errors are 0.4%. I preserved what happened in memory." });
  await delay(500);
  emit(runId, "postmortem.ready", { id: "inc-2026-0719", title: "Cache namespace rollout caused a cold-cache stampede" });
}
