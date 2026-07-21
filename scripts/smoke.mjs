#!/usr/bin/env node
/**
 * End-to-end smoke test for the Atlas loop.
 *
 *   node scripts/smoke.mjs [baseUrl]
 *
 * Boots nothing itself — point it at an already-running server (local or
 * deployed) and it drives the full incident lifecycle over the real HTTP + SSE
 * surface, asserting the invariants that matter:
 *
 *   1. deploy      → incident.detected
 *   2. investigate → timeline.updated with a resolvable root cause
 *   3. patch       → the regression FAILS before and PASSES after (the gate)
 *   4. recover     → scenario.recovered + postmortem.ready
 *
 * Exits non-zero on any failed invariant, so it works in CI and as a
 * pre-recording checklist.
 */

const BASE = process.argv[2] || process.env.ATLAS_URL || "http://127.0.0.1:3000";
const RUN = process.env.ATLAS_RUN_ID || `smoke${Date.now()}`;

const events = [];
let failures = 0;

function log(sym, msg) {
  console.log(`${sym} ${msg}`);
}
function assert(cond, msg) {
  if (cond) log("[32m✓[0m", msg);
  else {
    log("[31m✗[0m", msg);
    failures++;
  }
}
const seen = (type) => events.filter((e) => e.type === type);
const first = (type) => seen(type)[0];

async function waitFor(type, ms = 90_000) {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    if (first(type)) return first(type);
    await new Promise((r) => setTimeout(r, 500));
  }
  return null;
}

async function post(path, body) {
  const res = await fetch(`${BASE}${path}?run=${RUN}`, {
    method: "POST",
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`POST ${path} → ${res.status}`);
  return res.json().catch(() => ({}));
}

async function postStatus(path, body) {
  const res = await fetch(`${BASE}${path}?run=${RUN}`, {
    method: "POST",
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  return res.status;
}

// ── consume the SSE stream in the background ────────────────────────────────
const controller = new AbortController();
(async () => {
  const res = await fetch(`${BASE}/api/stream?run=${RUN}`, {
    signal: controller.signal,
  });
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      try {
        events.push(JSON.parse(line.slice(6)));
      } catch {}
    }
  }
})().catch(() => {});

// ── drive the loop ──────────────────────────────────────────────────────────
const started = Date.now();
try {
  console.log(`\nAtlas smoke test → ${BASE}  (run ${RUN})\n`);

  const landing = await fetch(BASE);
  const landingHtml = await landing.text();
  assert(landing.ok, "landing page responds successfully");
  assert(landingHtml.includes("Stop shipping fixes"), "landing page presents the proof-first promise");
  assert(landingHtml.includes('href="/demo"'), "landing page exposes the no-login demo path");
  assert(landingHtml.includes('href="/signup"'), "landing page exposes workspace signup");

  const runtime = await fetch(`${BASE}/api/runtime`).then((r) => r.json());
  console.log(`  mode=${runtime.mode} openai=${runtime.openAIConfigured} codex=${runtime.codexConfigured}\n`);

  await post("/api/deploy");
  assert(await waitFor("incident.detected", 30_000), "deploy triggers an incident");

  await post("/api/investigate");
  const timeline = await waitFor("timeline.updated", 90_000);
  assert(timeline, "investigation produces a causal timeline");
  if (timeline) {
    const rc = timeline.payload?.rootCause;
    assert(Boolean(rc?.statement), "root cause has a statement");
    assert((rc?.evidenceRefs?.length ?? 0) > 0, "root cause cites evidence");
  }
  if (process.env.ATLAS_EXPECT_MEMORY_RECALL === "true") {
    assert(await waitFor("memory.recalled", 15_000), "Engineering Memory retrieves the prior matching incident");
  }

  await post("/api/patch");
  const verdict = await waitFor("verify.result", 180_000);
  assert(verdict, "proof gate returns a verdict");

  const lines = seen("verify.output").map((e) => String(e.payload.line));
  const reproduced = lines.some((l) => l.startsWith("×"));
  const passedAfter = lines.some((l) => l.startsWith("✓"));
  assert(reproduced, "regression FAILS before remediation (red)");
  assert(passedAfter, "regression PASSES after remediation (green)");
  assert(verdict?.payload?.passed === true, "verify.result.passed === true");
  assert(Boolean(first("patch.ready")), "patch.ready emitted only after the gate");

  // The approval gate must REJECT an unapproved recovery.
  assert(
    (await postStatus("/api/recover", {})) === 400,
    "recovery without explicit approval is rejected (human gate holds)",
  );

  await post("/api/recover", { plan: "patched_redeploy", apply: true });
  assert(await waitFor("scenario.recovered", 60_000), "approved recovery returns the service to healthy");
  assert(await waitFor("postmortem.ready", 30_000), "postmortem is generated");

  const patch = first("patch.ready")?.payload;
  console.log(`\n  patch source: ${patch?.source ?? "?"}   files: ${(patch?.files || []).join(", ")}`);
} catch (error) {
  log("[31m✗[0m", `threw: ${error.message}`);
  failures++;
} finally {
  controller.abort();
}

const secs = ((Date.now() - started) / 1000).toFixed(1);
console.log(`\n${failures === 0 ? "[32mPASS[0m" : `[31mFAIL (${failures})[0m`}  ${events.length} events in ${secs}s\n`);
process.exit(failures === 0 ? 0 : 1);
