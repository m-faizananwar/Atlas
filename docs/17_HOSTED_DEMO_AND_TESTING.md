# Atlas — Hosted Demo and Final Testing Plan

## Purpose

This document defines the target measured-service topology and the final verification gates. **Current status:** the verified judge path is a deployable Atlas container using the controlled fixture and real red-to-green test execution. The separate measured `checkout-service` and traffic generator are not implemented and must not be implied in the submission unless completed.

Synthetic traffic and fixture telemetry are labelled synthetic everywhere. No external enterprise data, credentials, repositories, or infrastructure are used.

## Deployment topology

```
judge browser
  └─ Atlas control plane (long-lived Next.js container)
       ├─ run-scoped event bus → SSE
       ├─ GPT-5.6 agents
       ├─ per-run ProofPatch sandbox + Codex
       ├─ AtlasStore
       │    ├─ memory adapter (always available)
       │    └─ Supabase adapter (hosted Engineering Memory)
       └─ private network → checkout-service target
                              ├─ v2.7.9 healthy behavior
                              ├─ v2.8.0 cache namespace injury
                              ├─ v2.8.1 verified repair
                              └─ bounded synthetic traffic generator
```

Atlas and `checkout-service` run as separate long-lived containers. The target is reachable by Atlas over a private service network. Supabase is used only for durable memory; it is never in the SSE critical path.

## Judge paths

### Target measured-service path (not yet implemented)

1. Open the public Atlas URL; no login.
2. Atlas creates an opaque isolated run ID.
3. Start `v2.8.0`; the target receives synthetic checkout traffic.
4. Target measurements breach latency/error SLOs; Atlas speaks the measured injury.
5. Approve investigation; GPT-5.6 reconstructs the evidence-linked causal chain.
6. Run TimeShift against the observed incident.
7. Codex prepares a candidate in an isolated fixture workspace.
8. The immutable incident-specific test fails before and the identical test passes after the candidate.
9. Human approves the patched redeploy; the target changes to repaired behavior.
10. Atlas measures recovery and stores the postmortem/memory.

### Local path (mandatory fallback)

`npm install && npm run dev` starts replay mode without Supabase, OpenAI, hosting, or target credentials. It completes the same product journey with committed fixtures and real local red-to-green verification.

## Storage contract

`ATLAS_STORAGE=memory` remains the critical incident path. The implemented optional `AtlasStore` contract projects the same events into Supabase without delaying SSE:

```ts
interface AtlasStore {
  appendEvent(runId: string, event: AtlasEvent): Promise<void>;
  findSimilarMemories(scopeKey: string, fingerprint: string, limit?: number): Promise<StoredMemory[]>;
}
```

Persistence is asynchronous, ordered per run, idempotent on event sequence, and service-role mediated. Errors are contained outside the event/SSE path; the remote persistence and later-run recall gate is exercised by `npm run test:supabase-persistence -- <atlas-url>` after migrations are applied.

## Security boundaries

- Service-role credentials are server-only and never use a `NEXT_PUBLIC_` name.
- The browser communicates with Atlas routes, not directly with privileged Supabase operations.
- All tables have Row Level Security enabled; no anonymous write policy is required for the hackathon server-mediated design.
- Public users cannot submit arbitrary repository URLs, shell commands, Dockerfiles, or package scripts.
- ProofPatch works only in a fresh copy of the committed fixture, with timeout, output, file-scope, and resource limits.
- Run IDs are validated, logs are isolated, resets affect only the caller, and idle state expires.
- Secrets are excluded from Git and must not appear in screenshots, demo recordings, build logs, or Codex prompts.

## Final test matrix

### Build and repository

- [ ] Clean install succeeds from a fresh clone.
- [ ] Production build and TypeScript validation pass.
- [ ] Secret scan finds no credentials or private data.
- [ ] README local and hosted instructions match actual commands.

### Deterministic scenario

- [ ] Same seed produces the same metric shape and event ordering.
- [ ] Healthy target does not trigger an incident.
- [ ] Injured target breaches the expected latency/error thresholds.
- [ ] Recovery returns measurements to the healthy range.
- [ ] Every synthetic signal is visibly labelled.

### Run isolation

- [ ] Two browsers receive different run IDs.
- [ ] Deploying in A produces no events in B.
- [ ] Resetting A does not reset B.
- [ ] Sandboxes, approvals, postmortems, and Supabase rows remain run-scoped.
- [ ] 20 concurrent replay runs complete without cross-run leakage.

### Hosted target

- [ ] Atlas can start/stop bounded synthetic traffic.
- [ ] Atlas reads measured target health over the private network.
- [ ] Target loss produces a clear disconnected state, not fabricated metrics.
- [ ] A repaired release produces measured recovery before Atlas says “stable again.”

### Agents and evidence

- [ ] Every structured result validates with Zod.
- [ ] Every causal edge resolves to evidence.
- [ ] Claims are labelled observed, inferred, or uncertain.
- [ ] Unsupported-causal-claim rate is zero on the submission fixture.
- [ ] Voice messages contain only event/evidence-grounded facts.

### ProofPatch and safety

- [ ] Immutable incident-specific test genuinely fails before the patch and cannot be changed by Codex.
- [ ] The same test passes afterward.
- [ ] Full fixture suite passes.
- [ ] Verification failure keeps recovery locked.
- [ ] Original fixture remains unchanged after every run.
- [ ] Arbitrary repo/command input is rejected.
- [ ] Sandbox is deleted after success, failure, or timeout.

### Supabase Engineering Memory

- [ ] Hosted run persists incident, evidence, patch, verification, approval, and postmortem.
- [ ] Restarting Atlas does not lose persisted memory.
- [ ] A later run can retrieve one relevant prior incident.
- [ ] Supabase outage/time-out falls back to memory without breaking the demo.
- [ ] Anonymous clients cannot write privileged rows.

**Verified failure mode (2026-07-20):** with effective Supabase persistence enabled against the configured project before migrations, PostgREST rejected the absent tables but Atlas still completed all 12 judge-flow assertions in 7.6 seconds. This proves persistence failure does not interrupt SSE, proof, approval, recovery, or the postmortem-ready event.

### Replay and failure modes

- [ ] No OpenAI key: replay completes end to end.
- [ ] Agent timeout: hybrid resumes from the correct recorded stage.
- [ ] Codex failure: no patch approval is shown.
- [ ] SSE reconnect restores only the current run's history.
- [ ] Complete replay succeeds 10/10 times inside the video timing budget.

## Verified local acceptance — 2026-07-19

- Production build, lint, TypeScript, evidence-contract tests, proof-gate tests, and dependency audit pass.
- Ten consecutive no-key HTTP/SSE replay runs completed successfully.
- Every recorded causal timeline node and root cause has at least one validated EvidenceRef.
- The immutable incident-specific test fails before the candidate and passes afterward in a temporary sandbox.
- Recovery without explicit approval, recovery before proof, invalid phase ordering, and duplicate recovery are rejected server-side.
- SSE history is run-scoped and the stream emits 15-second heartbeats.

Hosted-target, Supabase, live-model, and media checks remain unverified because their external credentials or infrastructure are not available in this workspace.

## Verified production-server acceptance — 2026-07-20

- `npm run check` passes: lint, unit tests, production build, and TypeScript validation.
- The production HTTP/SSE smoke completed the full loop with 40 run-scoped events in 70.2 seconds.
- Investigation produced an evidence-linked root cause; the regression failed before and passed after the Codex patch; recovery without explicit approval returned an error; approved recovery produced healthy state and a postmortem.
- Signed-out requests to `/app`, `/app/control-room`, `/app/repositories`, and `/app/settings` redirect to `/login` with the safe destination preserved.
- Unauthenticated repository ProofPatch returns `401`.
- Same-origin public workflow actions work; cross-origin and `Sec-Fetch-Site: cross-site` mutations return `403`.
- `/api/health` and the container health check provide a hosting readiness signal without exposing secrets.
- The exact public Docker image built successfully with a 1.2 MB secret-excluded context, reported healthy, enforced `replay` + memory + repository-runner disabled, contained no configured server secret in its filesystem, and passed the 12-assertion HTTP/SSE journey in 7.7 seconds.
- A separate strict `ATLAS_MODE=live` run passed with no replay fallback: 39 events in 65.3 seconds and `patch source: codex`.

Supabase Auth responds successfully with the configured browser key and reports signup enabled. The Atlas public tables are still absent: migration installation and account-isolation tests remain open and must not be claimed as verified.

## Final acceptance state

The release is `RECOVERED`; measured latency and checkout errors are healthy; causal evidence, TimeShift, patch, failed-before/passed-after verification, approval, patched redeploy, postmortem, and Engineering Memory are visible. Atlas may say “I’m stable again” only after receiving healthy target measurements.

## Credential incident before initial setup

Any database password or service-role token pasted into chat, an issue, a build log, or another non-secret channel is considered compromised. Rotate it before first use. Do not attempt remote setup with exposed credentials.
