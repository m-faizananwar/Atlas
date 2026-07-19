# Atlas — Project Idea and Product Blueprint

> **The supervised AI control plane for software delivery.** Atlas connects release risk, incident evidence, counterfactual analysis, verified remediation, recovery, and learning in one continuous workflow.

**Hackathon:** OpenAI Build Week 2026  
**Track:** Developer Tools  
**Deadline:** July 21, 2026 at 5:00 PM PT  
**Status (2026-07-19):** Runnable replay MVP, authenticated workspace, live GPT/Codex adapters, timed replay artifacts, evidence inspection, and automated proof checks are implemented. Live adapters still require a credentialed insurance run; video, hosted URL, `/feedback`, and Devpost submission remain operator-owned gates.

## 1. Executive summary

Atlas is a developer tool for teams that deploy software and respond to production incidents. It watches one release from before deployment through recovery:

```text
Assess risk → record release → detect regression → investigate evidence
→ test a counterfactual → generate a patch → prove it → approve recovery
→ write the postmortem
```

Current tools divide this journey among CI/CD, observability, incident management, feature flags, source control, and coding agents. Atlas does not try to replace every underlying tool. It acts as the **reasoning and control layer** that turns their evidence into one supervised decision flow.

For the hackathon, Atlas uses one deterministic `checkout-service` incident. The telemetry is synthetic and clearly labeled; the repository, evidence links, test execution, approval gates, and red-to-green verification are real. Replay mode makes the full judge experience reliable without an API key.

## 2. The problem

When a release causes an incident, the on-call engineer must reconstruct what happened across disconnected systems:

- GitHub: what code changed?
- CI/CD: what was built and deployed?
- Datadog, Grafana, or Sentry: what changed in production?
- Feature flags: what was enabled and when?
- PagerDuty or Slack: what have people already learned?
- Local development tools: can the suspected failure be reproduced and fixed?

The expensive part is not always typing the final patch. It is correlating evidence, rejecting false hypotheses, deciding which intervention is safe, proving the fix, coordinating recovery, and preserving the learning afterward.

## 3. Product thesis

The crowded part of the market is “AI finds a likely root cause.” Atlas should not compete on that claim alone.

> A release should have one evidence graph and one supervised workflow from risk assessment through verified recovery. Every AI claim should be inspectable, every consequential action should require approval, and every proposed code fix should carry executable proof.

Differentiation, **ordered by how well each claim survives adversarial research** (see [COMPETITIVE-LANDSCAPE §F](docs/COMPETITIVE-LANDSCAPE.md)):

1. **TimeShift — counterfactual branch** asking which intervention would have prevented the incident. The claim that survives cleanest: no product runs counterfactual replay against a *real production incident timeline*. Antithesis does genuine counterfactual execution, but only inside its own pre-prod hypervisor. Claim *product* novelty, not *conceptual* — counterfactual RCA is published research.
2. **ProofPatch — the verification gate.** Narrow claim, stated precisely: test-first repair from a *written issue* is well established (SWE-bench grades on `FAIL_TO_PASS`; OpenHands, SapFix, Aardvark all do it). **Nobody derives the reproducing test from a production telemetry anomaly**, and nobody gates the redeploy on it.
3. **Workflow continuity** — as *integration*, not invention. Every arc exists somewhere; nothing joins pre-deploy risk to counterfactual-verified recovery.
4. **Evidence semantics:** causal claims are `observed`, `inferred`, or `uncertain`, and link to concrete evidence.
5. **Supervised autonomy:** Atlas proposes; the engineer approves patches and verified redeployments.

This is a defensible position—not a claim that no competitor has any of these individual capabilities. Three prior-art projects must be named in our own materials before a judge names them: **OpenAI Aardvark** (reproduce→patch→verify, from commits), the **Argo Rollouts self-healing demo** (deploy→rollback→agent PR→redeploy), and **Aurora** (investigate→PR→auto-postmortem).

## 4. Primary user and job to be done

**Primary user:** an on-call backend, platform, or SRE engineer responsible for a production service.

**Job to be done:**

> When a release degrades production, help me understand the causal chain, compare safe interventions, prove a narrow fix, and recover quickly without losing control.

**Desired outcomes:** fewer tool switches; faster path from alert to a reviewable explanation; reproducible proof for a proposed fix; explicit approval boundaries; and a postmortem assembled from the incident record.

## 5. The streamlined product flow

### Stage 0 — Reset and select scenario

**System:** Reset the virtual clock, fixture repository, event log, metrics, and cached run.  
**User sees:** Healthy `checkout-service v2.8.0`, synthetic-demo label, release summary.  
**Exit condition:** A clean, reproducible starting state.

### Stage 1 — Release Commander

**Input:** Release diff, migration surface, feature-flag change, affected service.  
**Process:** The MVP emits a seeded typed risk assessment with cited scenario factors. A live GPT-5.6 Release Commander is planned.
**Output:** Risk score, watch list, safeguards, and affected surfaces.  
**Human gate:** Deploy or cancel.  
**Fallback:** A deterministic recorded assessment; risk analysis never blocks the demo.

### Stage 2 — Flight Recorder

**Input:** Deployment lifecycle events and metric snapshots.  
**Process:** Append events to one ordered log with timestamp, actor, source, payload, and evidence reference.  
**Output:** Live release timeline streamed to the UI.  
**Invariant:** The event log is the source of truth; every panel is a projection of it.

### Stage 3 — Detect and open incident

**Input:** Seeded latency and error-rate series.  
**Process:** Deterministic threshold code detects the regression; AI is not used for the trigger.  
**Output:** Incident opened with breached thresholds and before/after windows.  
**User sees:** Healthy-to-degraded transition within the same control room.

### Stage 4 — Production Investigator

**Input:** Flight record, release diff, logs, metrics, flag history, and repository evidence.  
**Process:** GPT-5.6 uses a small read-only tool surface to test hypotheses. Named progress events stream to the UI.  
**Output:** Causal timeline, considered and eliminated suspects, root-cause statement, confidence, and evidence links.  
**Evidence rule:** Source references identify commits, logs, metric windows, flags, or deployment events. Causal edges separately declare whether the claim is observed, inferred, or uncertain.

### Stage 5 — TimeShift

**Input:** The causal graph and a curated intervention such as “keep `cache_v2` disabled.”  
**Process:** The current MVP replays a deterministic curated alternate branch and paired metric series. Live GPT-5.6 explanation is planned.
**Output:** A branching real-versus-alternate timeline, removed causal edges, predicted outcome, and bounded confidence.  
**Honesty boundary:** TimeShift is counterfactual analysis over a deterministic fixture, not a claim to reproduce arbitrary production systems.

### Stage 6 — ProofPatch

**Input:** Root-cause contract, evidence bundle, and fixture repository.  
**Process:** Atlas first locks and runs the existing incident-specific regression test; Codex may modify only the scoped source file and is forbidden to alter the test.
**Output:** Diff, changed files, test names, summary, and blast-radius assessment.  
**Human gate:** Review before application or recovery.  
**Fallback:** Replay the recorded Codex event stream, apply the recorded diff, and still run the real tests.

### Stage 7 — Verification

**Input:** Fixture repository before and after the patch.  
**Process:** Run the regression test against the failing revision, then the patched revision.  
**Output:** Visible red-to-green proof with real test output.  
**Acceptance rule:** “Fix ready” is impossible unless the required test passes after failing before.

### Stage 8 — Recovery

**Input:** Verified patch and impact summary.
**Process:** Present one patched-redeploy plan; execute the synthetic recovery only after explicit approval.
**Output:** Recovered health, completed action trail, and remaining risks.  
**Human gate:** No operational action executes without an explicit click.

### Stage 9 — Engineering Memory

**Input:** Evidence, hypotheses, counterfactual, patch, tests, approvals, and recovery.  
**Process:** The MVP emits a deterministic postmortem-ready artifact from validated incident events. A full GPT-5.6 postmortem writer is planned.
**Output:** Markdown report with summary, impact, timeline, root cause, remediation, prevention insight, and follow-ups.

## 6. Demo scenario

1. Release `v2.8.0` includes a cache migration and enables `cache_v2` on the checkout path.
2. Release Commander marks the combination high risk and recommends a guarded rollout.
3. The operator deploys for demonstration.
4. The flag activates before the cache is warm; concurrent misses produce a stampede.
5. P95 latency rises from roughly 240 ms to 840 ms and checkout errors cross the threshold.
6. The Investigator links the deploy, migration, flag event, log errors, and metric change.
7. TimeShift keeps the flag disabled and shows the paired green branch.
8. Codex adds a regression test and a narrow guard/warm-up fix.
9. The test fails before the patch and passes after it.
10. The engineer approves a patched redeploy; metrics recover; the postmortem is generated.

## 7. Product surfaces

The MVP is one control-room application, not a collection of separate dashboards:

- **Release header:** version, risk, status, synthetic-demo label, primary action.
- **Health strip:** latency, errors, release state, and sourced confidence.
- **Flight Recorder:** ordered deploy, flag, alert, investigation, patch, and recovery events.
- **Investigation feed:** named checks and tool outcomes—not hidden chain-of-thought.
- **Causal timeline:** observed/inferred/uncertain edges with evidence drawers.
- **TimeShift branch:** real and alternate paths diverging at one intervention.
- **ProofPatch review:** diff, regression test, verification output, blast radius, approval.
- **Recovery panel:** verified patched-redeploy plan, impact summary, and explicit approval gate.
- **Postmortem view:** generated from the event record, exportable as Markdown.

## 8. Technical architecture

### Application

- Single Next.js App Router application running as a long-lived Node process.
- TypeScript shared across UI, scenario engine, event contracts, and agent outputs.
- SSE from the server to one client-side event reducer.
- Supabase Auth and relational workspace/project metadata for the professional product entrance; the no-login judge sandbox and live event stream remain database-independent.
- In-memory, run-scoped event state plus committed JSON/Markdown artifacts keep replay deterministic even if Supabase is unavailable.

### AI and coding agents

- `@openai/agents` for typed GPT-5.6 runs, tools, streaming events, approvals, and tracing.
- `@openai/codex-sdk` for repository-aware patch generation in a workspace-write sandbox.
- Explicit reasoning and fast model IDs in separate environment variables.
- Zod schemas validate every boundary before state reaches the UI.

### Deterministic scenario engine

- Virtual clock and seeded metric functions.
- One scenario definition is the source of truth for events, charts, tools, and replay.
- A real local Git fixture gives evidence links and Codex a genuine working tree.

### Record/replay

- `ATLAS_MODE=record`: persist normalized application events and timing.
- `ATLAS_MODE=replay`: re-emit a known-good event stream without network access.
- `ATLAS_MODE=hybrid`: run live, then fall back at a stage boundary if necessary.
- Replay contains observable product actions and outputs, not private chain-of-thought.

### Safety

- Investigation tools are read-only.
- Patch generation is restricted to the fixture workspace.
- Test commands use an allowlist and timeout.
- Patch and recovery require separate approvals.
- Synthetic data is always labeled.

## 9. Core event and evidence model

```ts
type ClaimKind = "observed" | "inferred" | "uncertain";

type EvidenceRef = {
  id: string;
  source: "commit" | "log" | "metric_window" | "flag_event" | "deploy_event";
  label: string;
  locator: string;
};

type CausalEdge = {
  from: string;
  to: string;
  claimKind: ClaimKind;
  evidenceRefs: string[];
};
```

This separation prevents ambiguity between evidence source and confidence status.

## 10. Competitive landscape

### Closest commercial overlap

| Product | What overlaps | Atlas must not claim | Atlas opportunity |
|---|---|---|---|
| Datadog Bits Investigation + Bits Code | Investigation, production context, code fixes, tests, postmortems | “Only AI that investigates and fixes incidents” | Continuity from release risk through verified recovery and TimeShift |
| Resolve AI | Parallel hypotheses, code/telemetry evidence, causal timelines, remediation PRs | “Only autonomous AI SRE” | A smaller, legible, reproducible supervised workflow |
| Sentry Seer | RCA, solutions, code changes, tests, PRs, actionability scoring | “Only product generating code fixes” | System-level release context, paired reproduction, recovery loop |
| incident.io Investigations | Triage, suspect changes, Slack investigation, draft PRs, postmortems | “Only end-to-end incident workflow” | Executable verification and deployment control in one surface |
| Harness | Release verification, baseline comparison, rollback, change correlation | “Only safe deployment verifier” | Forward fix plus evidence-backed investigation and postmortem |
| PagerDuty AI Agents | Triage, runbooks, incident memory, controlled remediation | “Only supervised responder” | Repository-aware verified remediation |
| AWS, Azure, and Google operations agents | Evidence correlation, hypotheses, runbooks, recommended fixes | “Only agent correlating operational evidence” | Cloud-neutral fixture and code-level proof loop |

### Open-source and adjacent products

| Category | Projects | Pattern to learn from |
|---|---|---|
| AI SRE | HolmesGPT, IncidentFox, K8sGPT, Robusta | Read-only investigation, toolsets, deterministic analyzers, playbooks |
| Alert workflows | Keep | Dedupe and correlate before spending agent effort; declarative workflows |
| Observability | OpenTelemetry, Prometheus, Grafana, SigNoz, HyperDX, OpenObserve | Familiar evidence vocabulary, deploy annotations, correlated signals |
| Progressive delivery | Argo Rollouts, Flagger, Keptn, Kayenta | Baseline-versus-canary analysis, promotion gates, rollback safety |
| Chaos and reproduction | LitmusChaos, Chaos Mesh, Toxiproxy, Pumba | Reusable, controlled failure fixtures |
| Replay | rr, OpenReplay | Record once, replay deterministically, preserve causal context |
| Automated repair | SWE-agent, OpenHands, Aider, AutoCodeRover | Small test-driven repair loop, isolated execution, auditable changes |

### Feature patterns worth adapting—not copying

1. Datadog’s transparent investigation trace and production-context handoff.
2. Sentry’s actionability gate and editable RCA → solution → code stages.
3. Resolve’s parallel hypotheses and continuously updated context graph.
4. Harness and Argo’s baseline/canary verification and promotion gate.
5. PagerDuty’s incident memory and autonomy controls.
6. Google Cloud Assist’s evidence observations and preserved context.
7. HolmesGPT and Robusta’s read-only-by-default playbook model.
8. `rr`’s deterministic replay language and SWE-agent’s repair loop.

Atlas may adapt concepts and interaction principles, but must not copy proprietary UI, text, source code, or brand assets.

## 11. Why the idea can score well

### Technological implementation

- Codex is used to build the project and is embedded as the ProofPatch engine.
- GPT-5.6 uses tools and typed outputs in a non-trivial evidence workflow.
- Real tests prove the patch rather than decorating a static demo.
- Record/replay and schema validation show engineering depth.

### Design

- One coherent beginning, escalation, resolution, and artifact.
- The primary surface is a workflow, not a chatbot.
- Progress, uncertainty, evidence, and approvals are visible.

### Potential impact

- The audience and incident job are specific.
- The demonstration shows how context switching and verification work are reduced.
- The claim is bounded: a faster path to a reviewable, tested recovery—not guaranteed autonomous root cause.

### Quality of idea

- The individual capabilities have competitors, which validates demand.
- Workflow continuity, a counterfactual branch, and executable proof remain differentiated based on the products reviewed.

No plan can guarantee a win. The strongest strategy is to make these claims demonstrable in under three minutes and avoid unsupported “first” or “only” language.

## 12. Hackathon MVP and cuts

### Must ship

1. Healthy → deploy → degraded scenario.
2. Flight Recorder and streaming named investigation steps.
3. Evidence-linked causal timeline.
4. One curated TimeShift intervention.
5. One real red-to-green regression test and patch.
6. Explicit patch and recovery approval.
7. Recovered state and generated postmortem.
8. No-key replay mode with a reset command.

### Cut first

- Free-text counterfactuals.
- Live Release Commander call; keep a recorded typed assessment.
- Multi-incident evaluation dashboard.
- Architecture graph.
- Multiple repositories or real vendor integrations.

### Never spend hackathon time on

Authentication, billing, organizations, mobile, a real GitHub App, broad settings, or production Kubernetes control.

## 13. Agile delivery plan

Develop vertical slices, each ending in a narratable product state:

| Slice | Deliverable | Acceptance check |
|---|---|---|
| 1. Scenario | Healthy → deploy → incident in the real app | Repeatable 10/10 after reset |
| 2. Evidence | Flight Recorder, schemas, evidence drawer | Every causal edge resolves to evidence |
| 3. Investigation | Streaming steps and final timeline | Structured output validates; no unsupported edge |
| 4. TimeShift | One curated alternate branch | Same seed; expected divergence is deterministic |
| 5. ProofPatch | Regression test and narrow patch | Test fails before and passes after |
| 6. Recovery | Approval, redeploy animation, postmortem | Full flow completes within the video budget |
| 7. Replay/polish | Recorded stream, reset, errors, README | Fresh clone works without an API key |

For every slice: implement → validate → record → update build log → keep the main branch demonstrable.

## 14. Current repository assessment

### What is good

- Strong product narrative, explicit scope, user journey, demo script, and judging map.
- Architecture is intentionally small: one process and one language.
- Replay, evidence, synthetic-data labeling, and human approvals are excellent constraints.
- `AGENTS.md`, MIT license, environment example, decision log, and build log are professional foundations.
- The static control-room prototype establishes a coherent visual direction.

### What is not ready

- There is no `package.json`, Next.js app, test suite, fixture repository, event bus, recording, or reset script.
- The README currently shows target run commands that cannot run yet.
- Most must-have features remain marked “Not started.”
- The prototype begins degraded rather than demonstrating healthy → deploy → incident.
- Some documents still contain stale assumptions that must be corrected as implementation lands.

### Verdict

**Professional product-spec repository: yes. Professional runnable software repository: not yet.**

The structure is suitable for an agile hackathon only if the team stops expanding documents now and immediately builds the first replayable vertical slice. The current documentation is more than sufficient; implementation is the constraint.

### Superseding assessment — 2026-07-19

Section 14 above is the original kickoff assessment and is retained for history. The repository is now runnable: the no-key replay path, run-scoped SSE, evidence contracts, real fixture verifier, approval-gated recovery, professional workspace shell, and automated checks exist. Submission readiness still requires a credentialed GPT/Codex insurance run plus the hosted URL, screenshots, video, `/feedback` ID, and Devpost confirmation.

## 15. Definition of done

- A fresh clone installs and starts from the README.
- Replay mode needs no secret or external service.
- The full flow runs repeatedly and matches the video.
- The regression test visibly fails before and passes after the patch.
- Every causal claim is evidence-backed and uncertainty is honest.
- The README identifies supported platforms and limitations.
- Codex and GPT-5.6 use is visible in code, build log, README, and narrated video.
- The primary Codex build task supplies the required `/feedback` session ID.

## 16. Research sources

### Hackathon and OpenAI

- [OpenAI Build Week official rules](https://openai.devpost.com/rules)
- [OpenAI model catalog](https://developers.openai.com/api/docs/models)
- [OpenAI Agents SDK for TypeScript](https://openai.github.io/openai-agents-js/)
- [Agents SDK streaming](https://openai.github.io/openai-agents-js/guides/streaming/)
- [Agents SDK tracing](https://openai.github.io/openai-agents-js/guides/tracing/)
- [OpenAI Codex SDK package](https://www.npmjs.com/package/@openai/codex-sdk)

### Commercial products

- [Datadog Bits AI Agents](https://www.datadoghq.com/product/ai/bits-ai-agents/)
- [Datadog Bits Code](https://docs.datadoghq.com/bits_ai/bits_code/)
- [Sentry Seer](https://docs.sentry.io/product/ai-in-sentry/seer)
- [incident.io AI Platform](https://incident.io/ai-platform)
- [incident.io Investigations](https://incident.io/investigations)
- [Resolve AI SRE](https://website-prod.resolve.ai/product/ai-sre)
- [PagerDuty AI Agents](https://www.pagerduty.com/platform/ai-agents/)
- [Harness AI deployment verification](https://www.harness.io/products/continuous-delivery/ai-assisted-deployment-verification)
- [AWS Q Developer Operate](https://aws.amazon.com/q/developer/operate/)
- [Azure Observability Agent](https://learn.microsoft.com/en-us/azure/azure-monitor/aiops/observability-agent-overview)
- [Google Cloud Assist investigations](https://docs.cloud.google.com/cloud-assist/investigations)
- [Dynatrace root-cause analysis](https://www.dynatrace.com/platform/root-cause-analysis/)
- [Rootly AI](https://docs.rootly.com/ai/ai)
- [FireHydrant documentation](https://docs.firehydrant.com/)

### Open source and adjacent

- [HolmesGPT](https://github.com/HolmesGPT/holmesgpt)
- [IncidentFox](https://github.com/incidentfox/incidentfox)
- [K8sGPT](https://github.com/k8sgpt-ai/k8sgpt)
- [Robusta](https://github.com/robusta-dev/robusta)
- [Keep](https://github.com/keephq/keep)
- [OpenTelemetry Collector](https://github.com/open-telemetry/opentelemetry-collector)
- [SigNoz](https://github.com/SigNoz/signoz)
- [HyperDX](https://github.com/hyperdxio/hyperdx)
- [Argo Rollouts](https://github.com/argoproj/argo-rollouts)
- [Flagger](https://flagger.app/)
- [Keptn](https://github.com/keptn/lifecycle-toolkit)
- [LitmusChaos](https://github.com/litmuschaos/litmus)
- [Chaos Mesh](https://github.com/chaos-mesh/chaos-mesh)
- [Toxiproxy](https://github.com/shopify/toxiproxy)
- [rr](https://rr-project.org/)
- [SWE-agent](https://github.com/swe-agent/swe-agent)
- [OpenHands](https://github.com/OpenHands/OpenHands)
- [Aider](https://github.com/aider-ai/aider)

---

The detailed PRD, feature contracts, architecture, demo script, and submission plan remain in [`docs/`](docs/). This document is the canonical project overview; those documents are implementation references.
