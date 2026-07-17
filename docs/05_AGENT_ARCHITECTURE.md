# Atlas — Agent Architecture

The agents are **stages of one workflow**, not separate products. All LLM agents are defined with the OpenAI Agents SDK (TypeScript, `@openai/agents`) and run streamed; every `run_item_stream_event` is translated into an `AtlasEvent` on the SSE bus. ProofPatch is deliberately NOT an LLM handoff — it is an orchestrated pipeline step driving the Codex SDK, so its failure modes are containable.

```
              deploy click
                   │
          ┌────────▼─────────┐  GPT-5.6-terra · structured output · no tools
          │ Release Commander │─► risk_report {score, factors[], watchlist[]}
          └────────┬─────────┘
     anomaly fires │ (threshold code, not AI) → user clicks "Investigate"
          ┌────────▼─────────┐  GPT-5.6 · tools · streamed · maxTurns capped
          │   Investigator    │─► causal timeline + root cause + evidence refs
          └───┬──────────┬───┘
     pipeline │          │ optional: user asks a counterfactual
              │   ┌──────▼──────────┐  GPT-5.6 · high effort · paired series tool
              │   │ TimeShift agent │─► alternate timeline + verdict + confidence
              │   └─────────────────┘
          ┌───▼──────────────┐  Codex SDK · workspace-write sandbox · streamed
          │    ProofPatch     │─► diff + tests + machine-readable summary
          └───┬──────────────┘
          ┌───▼──────────────┐  same Codex thread resumed + real `npm test`
          │     Verifier      │─► pass/fail + live test output
          └───┬──────────────┘
          ┌───▼──────────────┐  GPT-5.6-terra · streamed markdown
          │ Postmortem Writer │─► postmortem document
          └──────────────────┘
```

## Contracts

Each agent documents: purpose, typed input, tools, typed output, evidence references, failure recovery, and human-approval boundary. **Agents propose; only the user approves code or operational changes.**

### 1. Release Commander
- **Purpose:** pre-deploy risk prediction — plants the narrative seed ("watch the flag").
- **Input:** deploy manifest, commit list + diff stats, flag changes (from scenario engine).
- **Tools:** none — one structured-output call, runs under the deploy animation (~10s cover).
- **Output (zod):** `{ riskScore: 0-100, level, riskFactors: [{factor, evidence}], watchlist: string[] }`
- **Failure:** timeout → "risk assessment unavailable", deploy proceeds. Never blocks the demo.

### 2. Investigator (centerpiece)
- **Purpose:** reconstruct the causal chain with evidence.
- **Input:** incident event, flight-record log, fixture repo path.
- **Tools (all read fixture data only):** `get_recent_deploys()` · `get_commit_diff(sha)` (real `git show`) · `get_metric_series(name, window)` · `get_error_logs(service, window)` · `get_feature_flags()` · `compare_windows(metric, before, after)`
- **Output (zod):** `{ steps: [{time, finding, evidenceRefs[]}], causal_edges: [{from, to, label, kind: observed|inferred|uncertain, evidenceRef}], rootCause: {statement, confidence}, eliminated: [{suspect, why}] }`
- **Streaming:** each tool call renders as a live feed line ("Reading diff for `a3f9c21`… found: enables `cache_v2`").
- **Failure:** per-step timeout → one retry → hybrid-splice recorded stream. `maxTurns` cap prevents demo-clock overrun.

### 3. TimeShift (counterfactual)
- **Purpose:** answer "which intervention would have prevented this?" — the signature demo beat.
- **Input:** causal timeline + counterfactual premise (curated chip or free text).
- **Tool:** `get_counterfactual_series(intervention)` — the same deterministic metric generator with the anomaly term zeroed. The model's job is the *narrative and verdict*, the data is paired and clean.
- **Output:** `{ premise, removed_edges[], altered_timeline[], predicted_metrics_ref, verdict: prevented|reduced|unchanged, confidence, reasoning }`
- **Effort:** `high` — it's an optional beat with natural talking time.

### 4. ProofPatch (Codex pipeline step)
- **Purpose:** generate a narrowly scoped, verified fix.
- **Input:** root-cause JSON + repo working tree.
- **Mechanism:** `codex.startThread({workingDirectory, sandboxMode: "workspace-write"})` → `runStreamed(patchPrompt)`; file-change events stream to UI; then `run("Summarize", {outputSchema})` for `{filesChanged, testNames, summary, blastRadius}`.
- **Prompt scope:** "fix the flagged cache path + add regression test in tests/checkout.test.ts; touch nothing else."
- **Failure ladder:** one Codex repair iteration → replay recorded Codex stream + `git apply` recorded diff (tests still run live) → `codex exec` CLI → canned diff.

### 5. Verifier
- **Purpose:** prove the patch. The most honest 10 seconds of the demo.
- **Mechanism:** resumes the same Codex thread ("run the test suite and report") AND independently runs real `npm test` (vitest, ~5s suite) via `child_process`, streaming output: red run (pre-patch recording) → green run (live).
- **Output:** `{ passed, tests: [{name, status}], output }` → enables **Approve & redeploy**.

### 6. Postmortem Writer (Engineering Memory)
- **Purpose:** close the loop while the narrator delivers the closing line.
- **Input:** full incident record (timeline, root cause, counterfactual verdict, patch summary, verification, recovery).
- **Output:** streamed markdown — summary, impact (incl. counterfactual delta: "~2,100 failed checkouts avoidable"), root cause, timeline, fix, action items.

## Where GPT-5.6 vs Codex is used (judging visibility)

| Stage | Engine | Live in demo? |
|---|---|---|
| Risk prediction | GPT-5.6-terra structured output | Yes (under animation cover) |
| Investigation + timeline | GPT-5.6 + tools via Agents SDK | Yes — streamed |
| Counterfactual | GPT-5.6 high effort | Yes (canned data, live reasoning) |
| Patch + tests | **Codex** (`@openai/codex-sdk`) | Yes — streamed file changes |
| Verification | Codex thread + real vitest run | Yes — real test results |
| Postmortem | GPT-5.6-terra streamed | Yes |
| App itself | **Built with Codex** (build log + `/feedback` session ID) | Submission evidence |
