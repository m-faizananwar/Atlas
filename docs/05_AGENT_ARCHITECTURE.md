# Atlas — Agent Architecture

The intelligence stages form **one workflow**, not separate products. In the implemented MVP, the Production Investigator is the live GPT-5.6 agent defined with the OpenAI Agents SDK. ProofPatch is deliberately not an LLM handoff: it is an orchestrated pipeline step driving the Codex SDK. Release risk, TimeShift, recovery, and postmortem are deterministic scenario stages on the same `AtlasEvent` bus. This distinction is part of the product's honesty boundary.

```
              deploy click
                   │
          ┌────────▼─────────┐  seeded structured scenario event
          │ Release Commander │─► risk card {score, factors[], watchlist[]}
          └────────┬─────────┘
     anomaly fires │ (threshold code, not AI) → user clicks "Investigate"
          ┌────────▼─────────┐  GPT-5.6 · tools · streamed · maxTurns capped
          │   Investigator    │─► causal timeline + root cause + evidence refs
          └───┬──────────┬───┘
     pipeline │          │ optional: user asks a counterfactual
              │   ┌──────▼──────────┐  deterministic validated scenario replay
              │   │ TimeShift agent │─► alternate timeline + verdict + confidence
              │   └─────────────────┘
          ┌───▼──────────────┐  Codex SDK · workspace-write sandbox · streamed
          │    ProofPatch     │─► allowlisted source diff + machine-readable summary
          └───┬──────────────┘
          ┌───▼──────────────┐  Atlas independently runs the immutable test
          │     Verifier      │─► pass/fail + live test output
          └───┬──────────────┘
          ┌───▼──────────────┐  deterministic artifact from validated events
          │    Postmortem     │─► postmortem-ready record
          └──────────────────┘
```

## Contracts

Each agent documents: purpose, typed input, tools, typed output, evidence references, failure recovery, and human-approval boundary. **Agents propose; only the user approves code or operational changes.**

### 1. Release Commander (seeded MVP stage)
- **Purpose:** pre-deploy risk prediction — plants the narrative seed ("watch the flag").
- **Input:** deploy manifest, commit list + diff stats, flag changes (from scenario engine).
- **Mechanism:** deterministic fixture event. A live model call remains future work.
- **Output (zod):** `{ riskScore: 0-100, level, riskFactors: [{factor, evidence}], watchlist: string[] }`
- **Failure:** timeout → "risk assessment unavailable", deploy proceeds. Never blocks the demo.

### 2. Investigator (centerpiece)
- **Purpose:** reconstruct the causal chain with evidence.
- **Input:** incident event, flight-record log, fixture repo path.
- **Tools (all read fixture data only):** `get_recent_deploys()` · `get_commit_diff(sha)` (real `git show`) · `get_metric_series(name, window)` · `get_error_logs(service, window)` · `get_feature_flags()` · `compare_windows(metric, before, after)`
- **Output (zod):** `{ steps: [{time, finding, evidenceRefs[]}], causal_edges: [{from, to, label, kind: observed|inferred|uncertain, evidenceRef}], rootCause: {statement, confidence}, eliminated: [{suspect, why}] }`
- **Streaming:** each tool call renders as a live feed line ("Reading diff for `a3f9c21`… found: enables `cache_v2`").
- **Failure:** per-step timeout → one retry → hybrid-splice recorded stream. `maxTurns` cap prevents demo-clock overrun.

### 3. TimeShift (curated deterministic counterfactual)
- **Purpose:** answer "which intervention would have prevented this?" — the signature demo beat.
- **Input:** causal timeline + the implemented curated premise (`cache_v2` remains disabled).
- **Mechanism:** replays the committed validated TimeShift event sequence and paired metric series. Free-text and live model reasoning remain future work.
- **Output:** `{ premise, removed_edges[], altered_timeline[], predicted_metrics_ref, verdict: prevented|reduced|unchanged, confidence, reasoning }`

### 4. ProofPatch (Codex pipeline step)
- **Purpose:** generate a narrowly scoped, verified fix.
- **Input:** root-cause JSON + repo working tree.
- **Mechanism:** Atlas first proves the immutable regression test fails. `codex.startThread({workingDirectory, sandboxMode: "workspace-write", networkAccessEnabled: false})` runs the repair; file-change progress streams to the UI; Atlas then enforces the one-file allowlist.
- **Prompt scope:** fix the existing failing regression test; modify only `src/cache.js`; never edit, delete, skip, or weaken tests; add no dependencies.
- **Failure ladder:** one Codex repair iteration → replay recorded Codex stream + `git apply` recorded diff (tests still run live) → `codex exec` CLI → canned diff.

### 5. Verifier
- **Purpose:** prove the patch. The most honest 10 seconds of the demo.
- **Mechanism:** Atlas independently runs the exact same native Node regression test before and after the Codex change. Recovery remains locked unless the test is genuinely red before and green after.
- **Output:** `{ passed, tests: [{name, status}], output }` → enables **Approve & redeploy**.

### 6. Postmortem artifact (Engineering Memory)
- **Purpose:** close the loop while the narrator delivers the closing line.
- **Input:** full incident record (timeline, root cause, counterfactual verdict, patch summary, verification, recovery).
- **Output:** the MVP emits a deterministic `postmortem.ready` artifact after successful recovery. Full generated Markdown remains future work.

## Where GPT-5.6 vs Codex is used (judging visibility)

| Stage | Engine | Live in demo? |
|---|---|---|
| Risk prediction | Seeded structured scenario | Deterministic |
| Investigation + timeline | GPT-5.6 + tools via Agents SDK | Yes — streamed |
| Counterfactual | Atlas deterministic TimeShift stage | Deterministic |
| Source repair | **Codex** (`@openai/codex-sdk`) | Verified live; replay is public default |
| Verification | Atlas immutable native Node test | Yes — real red-to-green result |
| Postmortem | Deterministic validated event artifact | Deterministic |
| App itself | **Built with Codex** (build log + `/feedback` session ID) | Submission evidence |
