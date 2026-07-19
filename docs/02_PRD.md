# Atlas — Product Requirements Document (PRD)

## Goals

1. Demonstrate the full closed loop — deploy → detect → investigate → counterfactual → verified fix → recovery → postmortem — in a single, polished, three-minute-demoable web app.
2. Make GPT-5.6 and Codex usage visible, real, and non-trivial (judging criterion #1).
3. Ship a runnable project a judge can start from the README with seeded data and zero private infrastructure.
4. Every AI claim in the UI is evidence-linked and labeled observed / inferred / uncertain.
5. Provide a hosted judge path where Atlas supervises a controlled checkout service receiving synthetic traffic, while preserving a zero-credential replay path.

## Non-goals (hackathon)

- Real production integrations (Datadog, PagerDuty, real GitHub App, real Kubernetes).
- Authentication, billing, organizations, user settings, permissions, mobile.
- Multi-repository support. One seeded repo (`checkout-service`) done deeply.
- Autonomous execution of consequential actions. Atlas proposes; humans approve.
- Handling arbitrary incidents. One deterministic scenario, deeply polished, plus fixtures for evaluation.

## Users & personas

### P1 — "Sam", backend engineer on call (primary)
- 3–8 years experience; owns checkout-service; gets paged at 2am.
- Pain: spends 45+ minutes reconstructing what changed across GitHub/Datadog/Slack before touching a fix.
- Atlas moment: opens one dashboard, watches the investigation stream, approves a verified patch, back to bed.

### P2 — "Priya", platform/SRE lead
- Owns deploy tooling and incident process for 40 engineers.
- Pain: every incident is a bespoke archaeology dig; postmortems are late and thin; the same class of failure repeats.
- Atlas moment: risk prediction gates the deploy; Engineering Memory accumulates causal knowledge; postmortems are free.

### P3 — "The judge" (meta-persona for this hackathon)
- Has 3 minutes and 35,000 competitors. Never runs code unless the video earns it.
- Needs: instant comprehension of the problem, a visible non-trivial AI workflow, a complete product experience, a credible impact story.

## Functional requirements

### FR1 — Deployment control room (dashboard)
- FR1.1 Show active release, service health, live metric tiles (latency, error rate, deploy events, Atlas confidence).
- FR1.2 "Deploy release" action starts the seeded deployment scenario.
- FR1.3 Health state transitions (HEALTHY → DEGRADED → RECOVERED) are visually unmistakable within 1s of state change.

### FR2 — Release Commander (pre-deploy risk)
- FR2.1 Given the release diff (commits, migration, flag change), produce a structured risk assessment: score, top risk factors, affected surfaces, recommended safeguards.
- FR2.2 Risk output is a typed JSON contract rendered as a risk card; every factor cites the commit/file that triggered it.

### FR3 — Flight Recorder (deployment event stream)
- FR3.1 Record deploy lifecycle events (build, migrate, flag toggle, rollout steps, metric snapshots) with timestamps, actor, service, and evidence refs.
- FR3.2 Events stream into the UI live (SSE) during deploy and replay deterministically in demo mode.

### FR4 — Anomaly detection (simulated trigger)
- FR4.1 The seeded scenario fires a latency spike + checkout error breach a fixed interval after deploy.
- FR4.2 Threshold breach flips the dashboard to incident state and auto-opens an investigation.

### FR5 — Production Investigator
- FR5.1 Multi-step AI investigation over the flight record, repo diff, logs, metrics, and flag history.
- FR5.2 Progress streams live as completed steps ("✓ Reading commits… ✓ Comparing metric windows… Found correlation") — never a spinner.
- FR5.3 Output: causal timeline (ordered events with causal edges), root cause statement, confidence, and per-edge evidence links labeled observed/inferred/uncertain.
- FR5.4 Clicking any timeline node opens its evidence (commit, log excerpt, metric window, flag event).

### FR6 — TimeShift (counterfactual replay)
- FR6.1 User asks a counterfactual from a curated list (e.g. "What if the feature flag was never enabled?") or free text.
- FR6.2 Output: alternate timeline diffed against the real one, predicted metric outcome, which intervention would have prevented the incident, and confidence with reasoning.
- FR6.3 Rendered as a side-by-side or branching timeline visualization.

### FR7 — ProofPatch (verified fix generation)
- FR7.1 Invoke Codex against the seeded repo to generate a narrowly scoped patch addressing the root cause.
- FR7.2 Lock an incident-specific regression test before invoking Codex, prove it fails, forbid Codex from editing it, then rerun the identical test after the patch and capture pass/fail.
- FR7.3 Present a PR-style review: diff, immutable test identity, red-to-green sandbox output, and scope/blast-radius summary. Human must click Approve.

### FR8 — Recovery (verified patched redeploy)
- FR8.1 Offer one verified patched-redeploy plan with blast radius and evidence.
- FR8.2 On approval, replay recovery in the simulator; dashboard returns to HEALTHY.

### FR9 — Engineering Memory (postmortem)
- FR9.1 MVP: emit a postmortem-ready record after verified recovery. Target: generate a full summary, impact, evidence-linked causal chain, counterfactual insight, remediation, and follow-ups.
- FR9.2 Markdown export is a post-hackathon target.

### FR10 — Demo mode
- FR10.1 `ATLAS_MODE=replay` runs the entire scenario off recorded AI outputs with realistic streaming pacing — zero network dependency, zero live-API failure risk.
- FR10.2 `ATLAS_MODE=live` makes real GPT-5.6/Codex calls with cached fallback on error.

### FR11 — Hosted target environment
- FR11.1 Run Atlas and a controlled `checkout-service` as separate long-lived containers.
- FR11.2 Generate real synthetic checkout requests and derive latency/error telemetry from those requests.
- FR11.3 Support healthy `v2.7.9`, injured `v2.8.0`, and verified repaired `v2.8.1` target states.
- FR11.4 Never accept arbitrary public repositories or arbitrary commands in the hosted ProofPatch sandbox.

### FR12 — Persistent Engineering Memory
- FR12.1 Default to bounded in-memory run state when no database is configured.
- FR12.2 With `ATLAS_STORAGE=supabase`, persist incidents, evidence, patches, verification, approvals, postmortems, and reusable memories.
- FR12.3 Supabase failure must not interrupt live SSE, investigation, verification, or local replay.
- FR12.4 Surface at least one previous similar incident in the final hosted demo; otherwise database persistence is not considered demo-complete.

## Non-functional requirements

- **NFR1 Reliability of demo:** the seeded scenario must complete end-to-end 10/10 runs in replay mode.
- **NFR2 Setup:** `cp .env.example .env.local && npm install && npm run dev` (or docker compose) — under 5 minutes for a judge; replay mode requires no API key.
- **NFR3 Latency perception:** every AI step shows streamed progress within 500ms of starting; no unexplained waits.
- **NFR4 Honesty:** synthetic data labeled "Demo mode / simulated telemetry" persistently in the UI.
- **NFR5 Code quality:** typed contracts between agents and UI; fixtures validated against JSON schemas; core logic covered by at least smoke tests.
- **NFR6 Isolation:** two simultaneous judge runs never share events, resets, sandboxes, approvals, or postmortems.
- **NFR7 Hosted safety:** fixed fixture only; sandbox resource/time limits; no arbitrary repository execution; secrets remain server-side.
- **NFR8 Graceful persistence:** hosted storage failures fall back to bounded memory with an explicit non-blocking status indicator.

## Success metrics (hackathon)

| Metric | Target |
|--------|--------|
| End-to-end demo runtime (deploy → postmortem) | ≤ 2.5 min narrated |
| Replay-mode reliability | 10/10 clean runs |
| Judge setup time from README | ≤ 5 min |
| Causal claims with evidence links | 100% |
| Unsupported-causal-claim rate in eval fixtures | 0 tolerated |
| Video length | < 3:00, audio covers Codex + GPT-5.6 usage |

## Evaluation plan (see also 11_JUDGING_STRATEGY.md)

Five deliberately different incident fixtures (flag-induced cache stampede, bad migration, N+1 regression, dependency bump, config typo). For each, score: event-extraction completeness, causal-ordering accuracy, unsupported-claim rate, counterfactual consistency, patch-matches-root-cause, time-to-brief. Deterministic checks for schema validity and evidence-reference integrity; small human rubric for reasoning quality.

## Future ideas (post-hackathon roadmap)

Real integrations (GitHub App, Datadog/Grafana/Sentry ingestion), multi-repo and service-graph awareness, learned risk models from org history, incident similarity search over Engineering Memory, Slack surface, progressive-delivery control (auto-pause rollouts), SOC2-friendly audit log.
