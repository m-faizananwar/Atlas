# Atlas — Feature Specification

Every feature ships with: clear input, structured output, loading state, failure state, and a human-approval boundary. Demo priority drives build order — a feature that doesn't make the 3-minute demo better is a distraction.

> **Current implementation snapshot (2026-07-19):** the table below records the kickoff baseline. The control room, run-scoped Flight Recorder/SSE, replay Investigator, evidence-labelled timeline, curated TimeShift, ProofPatch with real red-to-green verification, approval-gated recovery, postmortem artifact, and no-key timed replay are implemented. The live GPT Investigator and Codex adapters compile but remain uncredentialed. Release Commander remains seeded; free-text TimeShift and architecture graph remain cut.

## Priority index

| Feature | Demo priority | Status |
|---|---|---|
| Deployment Control Room (dashboard) | ★★★★★ | Prototype (static HTML in `/prototype`) |
| Flight Recorder event stream | ★★★★★ | Not started |
| Production Investigator | ★★★★★ | Not started |
| ProofPatch + Verification | ★★★★★ | Not started |
| TimeShift counterfactual | ★★★★★ (signature moment) | Not started |
| Incident Timeline visualization | ★★★★★ | Not started |
| Recovery (verified patched redeploy) | ★★★★ | Runnable replay slice |
| Engineering Memory / postmortem | ★★★★ | Not started |
| Release Commander risk card | ★★★ | Not started |
| Demo Mode (replay engine) | ★★★★★ (infrastructure) | Not started |
| Architecture graph | ★★ (cut if behind) | Not started |
| AI release notes | ★ (cut) | Cut |
| Synthetic user testing | ★ (cut) | Cut |

---

## 1. Deployment Control Room

- **Problem:** Incident state is scattered across six tools; nobody has one live picture of a release.
- **Solution:** Single dashboard: active release, health banner, metric tiles (latency, error rate, deploy time, Atlas confidence), deploy button, incident timeline panel, agent activity feed.
- **Inputs:** Scenario state stream (SSE) from the simulator; agent events.
- **Outputs:** Rendered live state; state transitions HEALTHY → DEGRADED → INVESTIGATING → FIX READY → RECOVERED.
- **States:** loading skeleton; empty ("no active release"); error banner with retry; degraded mode if stream drops (poll fallback).
- **Approval boundary:** Deploy, Approve patch, Approve recovery are explicit user clicks.

## 2. Release Commander (pre-deploy risk)

- **Problem:** The riskiest deploys (migration + flag + hot path) look identical to safe ones in CI.
- **Solution:** GPT-5.6 structured risk assessment over the release diff before deploy.
- **Inputs:** Commit list + diffs, migration files, flag changes, (fixture) historical incident notes.
- **Outputs (JSON contract):** `{ score: 0-100, level: LOW|MEDIUM|HIGH, factors: [{title, detail, evidence_ref, weight}], affected_surfaces: [], safeguards: [] }`
- **UI:** Risk card on the deploy pane; HIGH risk shows amber "Deploy anyway" confirmation — which the demo clicks, making the AI's foresight part of the story.
- **Failure:** if the model call fails, show "risk assessment unavailable" and allow deploy — never block the demo.

## 3. Flight Recorder

- **Problem:** Incident reconstruction fails because nobody recorded what happened in order.
- **Solution:** Append-only event log of the deployment: build, migrate, flag toggle, rollout %, metric snapshots, alerts. Every event: `{ts, actor, service, kind, payload, evidence_ref}`.
- **Inputs:** Simulator lifecycle hooks (fixture-driven).
- **Outputs:** SSE stream to UI + persisted scenario log consumed by the Investigator.
- **UI:** Live-scrolling event feed with kind-icons; each event expandable to raw payload.

## 4. Anomaly Detection (simulated)

- **Problem (demo):** We need a credible, deterministic "production broke" moment.
- **Solution:** Scenario engine ramps latency p95 from 240ms → 840ms and checkout errors 0.2% → 7.8% over ~20s after the flag flips; thresholds fire an incident.
- **Outputs:** `incident.opened` event with breached thresholds and metric windows.
- **Honesty:** UI permanently shows "Demo mode — simulated telemetry" chip.

## 5. Production Investigator

- **Problem:** Root-cause hunting is slow archaeology across tools.
- **Solution:** Multi-step agent (GPT-5.6) over flight record + repo + logs + metrics + flags. Streams named steps with live results, then emits a causal timeline.
- **Inputs:** Incident event, scenario log, repo access (seeded checkout-service), log/metric fixtures.
- **Outputs (JSON contract):** ordered `events[]`, `causal_edges[{from, to, label, kind: observed|inferred|uncertain, evidence_ref}]`, `root_cause{statement, confidence, evidence_refs}`, `suspects[]` considered and eliminated.
- **UI:** Streaming checklist ("✓ Reading 14 commits… ✓ Comparing metric windows… Found correlation: flag `cache_v2` ↔ latency"), then the timeline renders node by node. Eliminated suspects shown struck-through — the AI visibly *reasoned*, not pattern-matched.
- **Failure:** step timeout → retry once → fall back to cached investigation (replay asset) with a logged notice.

## 6. TimeShift (counterfactual replay) — signature feature

- **Problem:** Postmortems answer "what happened," never "which intervention would have prevented it."
- **Solution:** Counterfactual simulation: pick/type a "what if" (flag never enabled; migration deferred; rollout capped at 5%), GPT-5.6 re-reasons the causal graph with that edge removed and predicts the alternate outcome.
- **Inputs:** Causal timeline + counterfactual premise.
- **Outputs:** `{premise, altered_timeline[], removed_edges[], predicted_metrics, verdict: "incident prevented|reduced|unchanged", confidence, reasoning}`
- **UI:** Branching timeline — real (red path) vs counterfactual (green path) diverging at the intervention point; predicted metric sparklines.
- **Why it wins:** this is the moment no competing product demos (see COMPETITIVE-LANDSCAPE). It converts "AI summarized my incident" into "AI understands the causal structure well enough to run alternate realities."

## 7. ProofPatch (verified fix)

- **Problem:** AI-suggested code without proof shifts the verification burden to the exhausted on-call.
- **Solution:** Codex generates a narrowly scoped patch against the seeded repo *and* tests that reproduce the failure; both run in a sandboxed checkout; results attached.
- **Inputs:** Root cause + evidence, repo checkout, failing behavior description.
- **Outputs:** `{diff, tests[], sandbox_run: {before: fail, after: pass, output}, scope: files/lines, blast_radius, pr_draft: {title, body}}`
- **UI:** PR-style review pane — diff viewer, test file, red→green sandbox output, "Approve patch" button. Codex invocation is shown by name (judging visibility).
- **Failure:** sandbox failure → Codex gets one repair iteration → else fall back to cached verified patch.

## 8. Recovery Engine

- **Problem:** Even with a fix in hand, recovery is ad-hoc.
- **Solution:** One proposal: a verified patched redeploy with steps, test proof, and blast radius. Explicit approval replays recovery in the simulator; metrics visibly return to baseline. Atlas does not offer an automatic rollback action.
- **Outputs:** Recovery plan JSON; `deployment.recovered` event; dashboard → RECOVERED.

## 9. Engineering Memory (postmortem)

- **Problem:** Postmortems are late, thin, or skipped.
- **Solution:** GPT-5.6 composes the postmortem from artifacts already produced (timeline, root cause, counterfactual, patch, recovery): summary, impact, causal chain w/ evidence, what would have prevented it (from TimeShift), follow-ups. Markdown export.
- **UI:** Rendered document with evidence links; "copy as markdown."

## 10. Demo Mode (replay engine) — infrastructure, build first

- **Problem:** Live AI calls on stage = risk. Judges testing without API keys = requirement.
- **Solution:** Every agent call goes through a recorder: `live` mode calls OpenAI and records; `replay` mode streams recorded outputs with realistic pacing. The repo ships with recorded assets so `ATLAS_MODE=replay` needs no key.
- **Output:** deterministic 10/10 demo runs; judges get the full experience free.

## Cut list (explicitly not building)

Auth, billing, orgs, settings, permissions, mobile, real GitHub App, real observability integrations, multi-repo, release notes generator, synthetic user testing, architecture graph (unless time remains after polish).
