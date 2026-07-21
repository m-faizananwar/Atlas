# Atlas - API & Event Spec

> **Verified behavior (2026-07-19):** action routes are phase-gated and run-scoped; invalid sequencing returns 409, recovery without explicit approval returns 400, recovery before proof returns 409, and duplicate recovery returns 409. SSE restores run history and sends 15-second heartbeats.

## HTTP endpoints

Every request is scoped by an opaque browser run ID (`?run=<id>`; `x-atlas-run-id` is also accepted for non-EventSource clients). The SSE stream, actions, history, and reset operate only on that run.

| Method | Path | Body | Returns | Notes |
|---|---|---|---|---|
| POST | `/api/deploy` | `{scenarioId: "flag-rollout"}` | `{deployId}` | Starts virtual clock + scenario |
| GET | `/api/stream` | - | SSE | One connection; all events below |
| POST | `/api/investigate` | `{incidentId}` | `{runId}` | Streams via `/api/stream` |
| POST | `/api/counterfactual` | `{incidentId, question}` | `{runId}` | TimeShift |
| POST | `/api/patch` | `{incidentId}` | `{patchId}` | ProofPatch → Verifier pipeline |
| POST | `/api/recover` | `{incidentId, plan: "patched_redeploy", apply: true}` | `{ok}` | Requires passing proof gate and explicit approval click; no rollback action |
| GET | `/api/runtime` | - | `{mode, openAIConfigured, geminiConfigured, reasoningConfigured, codexConfigured, storage}` | Non-secret capability status only; never returns keys |
| GET | `/api/health` | - | `{ok, service, identity, storage}` | No-secret container health/readiness signal |
| POST | `/api/demo/reset` | - | `{ok}` | Dev/demo only; also a hotkey |

Authenticated GitHub App lifecycle:

| Method | Path | Returns | Security boundary |
|---|---|---|---|
| GET | `/api/github/connect` | Redirect to GitHub OAuth | Atlas session required; random state + PKCE; encrypted HttpOnly flow cookie |
| GET | `/api/github/callback` | Redirect to official App installation | Exact state check; exchanges the code server-side; flow expires after 15 minutes |
| GET | `/api/github/setup?installation_id=…` | Redirect to repository workspace | Never trusts the ID alone; proves the GitHub user can access the installation before persistence |
| POST | `/api/github/webhooks` | `{ok}` | Raw-body HMAC-SHA256 verification; constant-time comparison; delivery-ID idempotency |

The webhook handles installation delete/suspend/unsuspend and repository added/removed events. Uninstall marks synchronization inactive but retains Atlas incident history. No OAuth user token or installation token is stored in the database.

Planned hosted-target adapter endpoints (not implemented in the current source):

| Method | Path | Purpose |
|---|---|---|
| POST | `/internal/releases/:version/activate` | Activate healthy, injured, or repaired target behavior for an isolated run |
| GET | `/internal/telemetry?run=<id>` | Read measured synthetic latency, errors, cache misses, and recent logs |
| POST | `/internal/traffic/start` | Start bounded synthetic checkout traffic for a run |
| POST | `/internal/traffic/stop` | Stop and clean up traffic for a run |

## SSE `AtlasEvent` union (shared client/server type)

```ts
type AtlasEvent =
  // scenario / world
  | { type: "deploy.status";     stage: string; progress: number }
  | { type: "metrics.tick";      series: string; point: {t: number; v: number} }  // 1Hz
  | { type: "logs.line";         level: string; service: string; msg: string; ts: number }
  | { type: "flag.changed";      flag: string; enabled: boolean; actor: string }
  | { type: "incident.detected"; incidentId: string; summary: string; severity: string;
                                 breached: {metric: string; value: number; threshold: number}[] }
  | { type: "scenario.recovered" }
  // agents (mapped from Agents SDK stream events)
  | { type: "agent.started";     agent: AgentName }
  | { type: "agent.thought";     agent: AgentName; textDelta: string }
  | { type: "agent.tool_call";   agent: AgentName; tool: string; args: unknown }
  | { type: "agent.tool_result"; agent: AgentName; tool: string; summary: string }
  | { type: "agent.handoff";     from: AgentName; to: AgentName }
  | { type: "risk.report";       report: RiskReport }
  | { type: "timeline.updated";  steps: TimelineStep[]; edges: CausalEdge[] }
  | { type: "counterfactual.result"; result: CounterfactualResult }
  // codex pipeline
  | { type: "runtime.status";    requestedMode: "replay"|"live"|"hybrid"|"record";
                                  activeMode: "replay"|"live"; provider: "fixture"|"gpt-5.6"|"codex";
                                  message: string }
  | { type: "codex.file_change"; path: string; kind: "edit"|"add"|"delete" }
  | { type: "codex.progress";    textDelta: string }
  | { type: "patch.candidate";   diff: string; summary: PatchSummary }
  | { type: "patch.ready";       diff: string; summary: PatchSummary }
  | { type: "verify.output";     line: string }
  | { type: "verify.result";     passed: boolean; tests: {name: string; status: "pass"|"fail"}[] }
  // postmortem
  | { type: "postmortem.delta";  textDelta: string }
  | { type: "postmortem.ready";  id: string };
```

## Core data contracts (zod schemas in `lib/agents/schemas.ts`)

```ts
RiskReport         { riskScore: number; level: "LOW"|"MEDIUM"|"HIGH";
                     riskFactors: {factor: string; evidence: EvidenceRef}[];
                     watchlist: string[]; safeguards: string[] }

TimelineStep       { time: string; finding: string; evidenceRefs: EvidenceRef[] }
CausalEdge         { from: string; to: string; label: string;
                     kind: "observed"|"inferred"|"uncertain"; evidenceRef?: EvidenceRef }
RootCause          { statement: string; confidence: number; evidenceRefs: EvidenceRef[] }

EvidenceRef        { kind: "commit"|"log"|"metric_window"|"flag_event"|"deploy_event";
                     ref: string;              // sha | logId | seriesId@t1..t2 | flagName | eventId
                     label: string }

CounterfactualResult { premise: string; removedEdges: string[];
                       alteredTimeline: TimelineStep[];
                       verdict: "prevented"|"reduced"|"unchanged";
                       confidence: number; reasoning: string;
                       counterfactualSeries: string }   // seriesId for green overlay

PatchSummary       { filesChanged: string[]; testNames: string[];
                     summary: string; blastRadius: string }
```

## Conventions

- SSE responses set `Content-Type: text/event-stream`, `Cache-Control: no-cache`, immediate flush, 15s heartbeat comments.
- Browser-triggered mutation routes reject a mismatched `Origin` and `Sec-Fetch-Site: cross-site`. Signed GitHub webhooks use HMAC verification instead because GitHub is intentionally cross-origin.
- Every event carries a monotonically increasing `seq` and `ts` (added by the bus) - recordings preserve inter-event timing for realistic replay.
- Event IDs and sequences are monotonic within a run. Different browser runs never share an emitter or event log.
- Evidence refs are resolvable by the UI: `commit` → diff drawer (real `git show`), `metric_window` → chart region highlight, `log` → log excerpt drawer, `flag_event` → flight-recorder entry.
- All agent outputs are validated against zod schemas server-side; invalid output → one retry with validation error appended → fall back to recording.
- `patch.ready` is emitted only after a failing pre-test and passing post-test. `/api/recover` independently requires a passing `verify.result` in that run and returns HTTP 409 otherwise.
