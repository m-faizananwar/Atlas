import { emit } from "@/lib/bus";
import { verifyCandidatePatch } from "@/lib/verifier";

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function runDeployment() {
  emit("deploy.status", { stage: "Building release", progress: 20 });
  emit("flight.event", { title: "Release v2.8.0 deployed", detail: "checkout-service · production · commit 8d41c2a", tag: "DEPLOY", tone: "cyan" });
  await delay(650);
  emit("deploy.status", { stage: "Applying cache migration", progress: 58 });
  emit("flight.event", { title: "Redis migration completed", detail: "cache key namespace changed · 42k keys", tag: "MIGRATION", tone: "amber" });
  await delay(650);
  emit("deploy.status", { stage: "Enabling cache_v2", progress: 86 });
  emit("flight.event", { title: "cache_v2 flag enabled", detail: "100% rollout · actor: release-bot", tag: "FEATURE FLAG", tone: "amber" });
  await delay(900);
  emit("metrics.tick", { latency: 842, errors: 7.8, health: "DEGRADED" });
  emit("flight.event", { title: "Checkout latency spike detected", detail: "p95 crossed 800 ms · error rate rising", tag: "ANOMALY", tone: "red" });
  emit("incident.detected", { title: "INC-2026-0719", summary: "Checkout failure rate is 7.8%", severity: "SEV-1" });
}

export async function runInvestigation() {
  emit("agent.started", { agent: "Production Investigator" });
  for (const step of [
    "Reading 14 commits from checkout-service",
    "Comparing healthy and degraded metric windows",
    "Checking migration and feature flag chronology",
    "Found correlation: cache_v2 ↔ p95 latency"
  ]) { emit("agent.step", { agent: "Production Investigator", text: step }); await delay(720); }
  emit("timeline.updated", { rootCause: "The new reader uses a v2 cache namespace before the migration has warmed it. Cache misses trigger synchronous database reads.", confidence: 92 });
}

export async function runCounterfactual() {
  emit("agent.started", { agent: "TimeShift" });
  await delay(550);
  emit("counterfactual.result", { verdict: "prevented", confidence: 87, detail: "If cache_v2 had remained disabled, the legacy reader would have served warm keys: p95 198 ms, checkout errors 0.4%." });
}

export async function runPatch() {
  emit("agent.started", { agent: "ProofPatch" });
  for (const text of ["Confining change to cache namespace fallback", "Writing incident-derived regression test", "Preparing sandbox verification"]) { emit("codex.progress", { text }); await delay(620); }
  emit("patch.ready", { summary: "Add a legacy namespace fallback while cache_v2 warms, plus a regression test.", diff: "- return `checkout:v2:${id}`\n+ return cache.get(`checkout:v2:${id}`) ?? cache.get(`checkout:${id}`)", files: ["src/cache/namespace.ts", "src/cache/namespace.test.ts"] });
  const result = await verifyCandidatePatch();
  emit("verify.output", { line: result.failedBefore ? "× cache namespace fallback is absent (real fixture failure)" : "! Expected failing test did not fail" });
  await delay(450);
  emit("verify.output", { line: result.passedAfter ? "✓ cache namespace fallback protects a cold v2 cache (real sandbox pass)" : "! Candidate patch did not pass the fixture test" });
  emit("verify.result", { passed: result.failedBefore && result.passedAfter, tests: 1 });
}

export async function runRecovery() {
  emit("deploy.status", { stage: "Applying approved patched redeploy", progress: 45 });
  await delay(700);
  emit("scenario.recovered", { latency: 198, errors: 0.4 });
  emit("flight.event", { title: "Patched release is healthy", detail: "p95 198 ms · checkout errors 0.4%", tag: "RECOVERY", tone: "green" });
  await delay(500);
  emit("postmortem.ready", { id: "inc-2026-0719", title: "Cache namespace rollout caused a cold-cache stampede" });
}
