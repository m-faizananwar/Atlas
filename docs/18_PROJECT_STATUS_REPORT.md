# Atlas — Comprehensive Project Status Report

**Report date:** 2026-07-19  
**Hackathon:** OpenAI Build Week 2026  
**Track:** Developer Tools  
**Deadline:** July 21, 2026 at 5:00 PM PT  
**Current branch:** `main`  
**Baseline commit when this report was prepared:** working tree after `40dfd5c`

**Latest verification:** active `codex/submission-readiness` branch after `origin/main@bd3670c`.

## 1. Executive summary

Atlas is an operationally self-aware software delivery system. It observes a release, detects when the system is hurt, explains the injury with evidence, explores a safer alternate timeline, prepares and proves a repair, requests human approval, performs a patched redeploy, verifies recovery, and remembers the incident.

The final product sentence is:

> Your software can tell you where it hurts, show you why, prove a repair, ask before touching production, recover, and remember.

Atlas is not a generic chatbot, monitoring dashboard, or fully autonomous production operator. Its differentiation is the supervised continuous workflow:

```
observe → detect pain → investigate → evidence-linked cause → TimeShift
→ incident-derived test → Codex patch → red/green proof → human approval
→ patched redeploy → measured recovery → Engineering Memory
```

The repository currently contains a polished landing page, a fail-closed private workspace with persistent local accounts, a runnable no-login deterministic evaluation sandbox, and compiled live GPT-5.6/Codex adapters. The workspace now includes functional deployment, incident, repository, memory, settings, and control-room surfaces. Remote Supabase auth still requires a run with rotated credentials and applied migrations. The live AI adapters also require a credentialed insurance run; the hosted target is not yet implemented.

## 2. Problem and audience

### Problem

During an incident, engineers reconstruct one causal story from disconnected tools: source control, CI, metrics, logs, traces, feature flags, deployment events, and team chat. The repair is often small; finding and proving the cause consumes most of the response time.

### Primary users

- On-call backend engineers who need a trustworthy path from alert to repair.
- Platform and SRE leads who need repeatable incident evidence and organizational memory.
- Developer-tool evaluators who need a complete, runnable workflow rather than a collection of AI outputs.

### Job to be done

When a release degrades production, tell me what changed, prove what caused the degradation, prepare the narrowest repair, demonstrate that it works, and preserve the learning—without acting beyond my approval.

## 3. Product model: a living software system

The “living system” framing is an interface and architecture model, not a consciousness claim.

| Concept | Atlas implementation |
|---|---|
| Body | Repository, service, release, runtime dependencies |
| Senses | Metrics, logs, commits, migrations, flags, deploy events |
| Pain receptors | Deterministic SLO/anomaly detectors |
| Nervous system | Typed event bus and SSE |
| Brain | Release Commander, Investigator, TimeShift |
| Voice | Evidence-grounded `atlas.voice` events |
| Immune system | ProofPatch and red-to-green verification |
| Memory | Event recordings, incidents, postmortems, Supabase memory |
| Hands | Deploy/repair actions locked behind explicit approval |
| Homeostasis | Healthy baseline restored and measured after repair |

The voice may report measured pain and request permission. It may not fabricate feelings, hide uncertainty, reveal private chain-of-thought, or pressure a person to approve an action.

## 4. Final demonstration scenario

Atlas supervises one controlled `checkout-service` deeply.

1. Healthy release `v2.7.9` serves synthetic checkout requests.
2. Release `v2.8.0` introduces a cache namespace migration and enables `cache_v2`.
3. The v2 namespace is cold; misses force synchronous data reads.
4. Measured p95 latency rises from approximately 240 ms to 842 ms.
5. Checkout errors rise from approximately 0.2% to 7.8%.
6. Atlas reports the injury and requests permission to investigate.
7. The Investigator reconstructs an evidence-linked causal timeline.
8. TimeShift asks what would happen if `cache_v2` remained disabled.
9. ProofPatch creates a narrow fallback and incident-derived regression test.
10. The test fails before the repair and passes after it.
11. A person approves a patched redeploy. Atlas does not expose rollback.
12. Healthy target measurements return before Atlas claims recovery.
13. A postmortem and reusable memory are persisted.

## 5. Architecture

### Core invariant

The run-scoped event log is the single source of truth. Scenario events, agent output, Codex progress, verification, voice, and recovery all enter the same typed event stream. The browser reduces that stream into the interface. Recording persists it; replay re-emits it.

### Final topology

```
judge browser
  └─ Atlas: long-lived Next.js container
       ├─ public judge sandbox at /demo
       ├─ persistent SQLite auth locally / Supabase Auth when configured
       ├─ protected /app workspace and operational pages
       ├─ API actions + run-scoped SSE
       ├─ bounded Map<runId, RunState>
       ├─ GPT-5.6 Agents SDK graph
       ├─ Codex ProofPatch sandbox
       ├─ AtlasStore
       │    ├─ memory adapter (mandatory fallback)
       │    └─ Supabase adapter (persistent Engineering Memory)
       └─ private service network
            └─ controlled checkout-service + synthetic traffic
```

### Session isolation

Each browser creates an opaque run ID. Every action, event log, SSE subscription, reset, sandbox, and future database row is run-scoped. Idle in-memory runs expire after two hours and the process retains at most 100 active runs.

### Storage

- Persistent SQLite identity provides zero-setup local accounts using scrypt password hashes, token-hashed sessions, and HttpOnly cookies.
- Supabase Auth provides hosted account identity and cookie-backed sessions for `/app` when configured.
- Supabase tables store profiles, workspaces, memberships, and project metadata under RLS.
- Live event delivery remains in memory for latency and reliability.
- `ATLAS_STORAGE=memory` is the no-credential judge/local default.
- `ATLAS_STORAGE=supabase` asynchronously persists incidents and Engineering Memory.
- Supabase is never in the critical path between an agent and the UI.
- If Supabase is unavailable, Atlas continues in memory and shows a non-blocking status.

### Recovery boundary

Atlas offers no rollback action. Recovery requires:

1. A reproduced failure.
2. A passing post-repair test.
3. A passing full fixture suite.
4. An explicit human approval.
5. Healthy target measurements after the patched redeploy.

## 6. Locked stack

| Concern | Decision |
|---|---|
| Application | Next.js 15.5.16 App Router, React 19, long-lived Node process |
| Language | TypeScript |
| Interface | Tailwind CSS 4, reusable local UI components, Lucide icons, GSAP/Locomotive on the landing experience |
| Streaming | SSE over Next.js route handlers |
| Runtime state | Process-global, run-scoped bounded event registry |
| Validation | Zod at AI and data boundaries |
| Live reasoning | OpenAI Agents SDK 0.13.5; GPT-5.6 Investigator with controlled tools |
| Repair | `@openai/codex-sdk` 0.144.6 in a scoped writable sandbox |
| Verification | Temporary fixture copy + real Node test execution |
| Persistence | Memory adapter plus optional Supabase adapter |
| Product identity | Persistent SQLite local identity; Supabase Auth SSR sessions plus RLS-protected workspaces/projects when configured |
| Hosted target | Separate long-lived controlled checkout-service container |
| Source artifact | Public controlled fixture repository / optional PR |
| Deployment | Container hosting; never serverless for the full Atlas process |

## 7. Implementation inventory

### Implemented and exercised

- Timed JSONL replay artifacts emitted through the shared run-scoped event bus.
- Clickable causal evidence inspection with source, classification, label, and locator.
- Route-level phase guards, duplicate-recovery rejection, and 15-second SSE heartbeats.
- Automated evidence-contract, recovery-gate, and fixture-verifier tests.
- Ten consecutive no-key HTTP/SSE replay journeys completed successfully on 2026-07-19.

- Next.js landing page at `/`, no-login control room at `/demo`, and protected product at `/app`.
- Persistent local email/password signup and sign-in, scrypt password hashing, token-hashed HttpOnly sessions, and server-side sign-out invalidation.
- Supabase email/password signup, sign-in, password recovery/update, sign-out, and PKCE auth callback when configured.
- Supabase SSR browser/server clients with cookie refresh and server-validated protected routes.
- Professional workspace shell with account identity, workspace/project overview, and authenticated control-room entry.
- Protected Overview, Deployments, Incidents, Repositories, Engineering Memory, and Settings routes with active navigation and responsive layout.
- Real GitHub App OAuth-first installation flow with state, PKCE, verified installation ownership, and selected-repository synchronization.
- Persistent GitHub installation/repository records through SQLite or Supabase, plus signed idempotent webhooks for selection changes, suspension, and uninstall unsync.
- Persistent workspace identity forms through the selected SQLite or Supabase provider.
- Inspectable release ledger, incident evidence, proof gates, and Engineering Memory records.
- Fail-closed workspace routing: missing configuration or session redirects both `/app` and `/app/control-room` to sign-in.
- Workspace migration with profiles, workspaces, memberships, projects, RLS policies, and automatic starter-workspace provisioning.
- Responsive control-room interface and design system.
- Typed `AtlasEvent` union.
- Run-scoped SSE stream and API actions.
- Browser run IDs and bounded process-global run registry.
- Two-session isolation smoke test: one judge's deploy events did not reach the other.
- Deterministic release → incident → investigation → TimeShift → patch → recovery flow.
- Evidence-grounded Atlas voice states: calm, pain, thinking, request, recovered.
- Living-system body panel: senses, nervous system, brain, memory, immune system, hands.
- Controlled checkout fixture with a deliberate namespace defect.
- Temporary sandbox verifier.
- Real test failure before the deterministic candidate repair and pass afterward.
- Human-approved patched redeploy flow; no rollback UI/API.
- Synthetic incident and postmortem artifacts.
- Production build on Next.js 15.5.16.
- Supabase SQL migrations for account/workspace metadata and optional Engineering Memory, with RLS and no anonymous privileged policies.
- Live/replay/hybrid runtime selection with non-secret `/api/runtime` status.
- GPT Investigator with commit, deploy, flag, metric, and log evidence tools.
- Zod v4 structured investigation output with evidence classification.
- Codex ProofPatch adapter using a fresh temporary Git workspace, disabled network, and one-file allowlist.
- Dynamic root-cause, confidence, causal timeline, patch source, file list, and diff rendering.
- Strict candidate → verification → ready lifecycle; approval appears only after proof.
- Server-side recovery proof gate (409 before proof, 200 after proof).
- Full HTTP/SSE and in-app browser replay smoke tests.

### Scaffolded or not yet exercised

- Remote Supabase signup/login/recovery and RLS behavior: application and schema implemented, not credential-tested or migrated remotely.
- Persistent Engineering Memory Supabase adapter: schema exists, application adapter does not.
- Hosted topology and acceptance plan.
- Live GPT/Codex adapters: implemented and build-validated, not credential-validated.
- `record` mode writes normalized, redacted, timed JSONL stage artifacts. A credentialed insurance run is still required before replacing the committed deterministic recordings.

### Not yet implemented

- Live GPT-5.6 TimeShift and Postmortem agents.
- Credentialed GPT/Codex insurance run and committed replay recording.
- Full evidence drawer and resolvable causal edges in the UI.
- Credentialed known-good GPT/Codex insurance recordings (the recorder and deterministic JSONL artifacts now exist).
- Hosted checkout-service target and real synthetic traffic generator.
- Dockerfiles/container deployment configuration.
- `AtlasStore` interface, memory adapter, and Supabase adapter.
- Cross-run incident similarity retrieval.
- Automated root-app unit, integration, and browser tests.
- Credentialed GitHub App installation test and optional ProofPatch pull-request creation.
- Final screenshots, video, hosted URL, `/feedback` ID, and Devpost submission.

## 8. Current verification evidence

| Check | Result |
|---|---|
| `npm run build` | Pass |
| TypeScript validation through Next build | Pass |
| `git diff --check` | Pass at last implementation checkpoint |
| Fixture before candidate | Expected failure observed |
| Temporary sandbox after candidate | Pass observed |
| Two judge run isolation | Pass: B received no A events |
| Credential scan | No credentials found in repository at last check |
| Local signup/sign-in without Supabase | Pass: persistent SQLite account, workspace, and starter project created |
| `/app` without a valid session | Pass: redirects to `/login` |
| `/app/control-room` without a valid session | Pass: redirects to `/login` |
| Authenticated workspace route audit | Pass: Overview, Deployments, Incidents, Repositories, Memory, Settings, and control room rendered |
| Repository authorization surface | Pass: pasted-URL connection removed; only verified GitHub App installations appear authorized |
| GitHub webhook signature vector | Pass: official HMAC-SHA256 valid vector accepted and tampered body rejected |
| GitHub remote installation | Not run: App must be registered and server-only credentials configured |
| Workspace settings | Pass: operator and workspace names persisted and appeared across the shell |
| Guest `/demo` without account | Pass: remains available and isolated |
| Supabase remote connection | Intentionally not attempted; exposed credentials require rotation |
| Recovery before proof | Rejected with HTTP 409 |
| Recovery after proof | Accepted with HTTP 200; recovery and postmortem events observed |
| Browser replay journey | Pass through approved recovery |
| Live GPT/Codex call | Not run: no project OpenAI credential configured |

This evidence does not make remote Supabase auth, the live AI adapters, hosted target, Engineering Memory adapter, recorder, or automated E2E suite complete.

## 9. Competitive position

Research covers commercial AI SRE products, observability platforms, incident tools, delivery systems, hyperscaler agents, and open-source projects. Strong incumbents already perform parts of the workflow. Atlas must not claim that nobody investigates, fixes, verifies, or rolls back software.

The defensible demonstration is the continuity of:

```
release context → measured injury → evidence-linked causality
→ counterfactual incident branch → incident-derived red/green proof
→ approval-gated forward recovery → persistent memory
```

The closest relevant patterns include Datadog Bits, Resolve AI, Sentry Seer, Harness verification, incident.io, Argo Rollouts agent demos, OpenAI Aardvark, HolmesGPT, and Antithesis counterfactual debugging. See `COMPETITIVE-LANDSCAPE.md` for calibrated claims.

## 10. Judging alignment

| Criterion | Final proof |
|---|---|
| Technological implementation | GPT-5.6 agent graph, embedded Codex repair, typed evidence, real sandbox tests, live hosted measurements, replay reliability |
| Design | One coherent emotional and operational journey; system body/voice; no unexplained loading states |
| Potential impact | Specific on-call/platform audience; reduces fragmented investigation and improves repair trust |
| Quality of idea | Evidence-grounded system persona, TimeShift, incident-derived test gate, and continuous supervised recovery/memory loop |

## 11. Security and honesty

- Synthetic traffic and fixture telemetry are always labelled synthetic.
- The hosted service belongs to Atlas; it is not presented as an enterprise production environment.
- The public demo accepts no arbitrary repository, Dockerfile, package script, or shell command.
- Service-role credentials remain server-only and absent from Git.
- Any credential pasted into chat or another non-secret channel is rotated before use.
- The system may investigate and patch a sandbox autonomously; consequential deployment requires approval.
- Voice messages are derived from typed state/evidence, not hidden chain-of-thought.

## 12. Principal risks

| Risk | Mitigation |
|---|---|
| Live GPT/Codex latency or failure | Record known-good runs; hybrid stage fallback; replay is always complete |
| Hosted target delays | Controlled target with three deterministic versions; local replay remains submission-safe |
| Public sandbox abuse | Fixed fixture, no arbitrary input, timeout/resource/file-scope limits, cleanup |
| Supabase outage | Async persistence and immediate memory fallback |
| Concurrent judge leakage | Run-scoped registry, API, SSE, sandbox, and database rows; concurrency tests |
| Persona reduces trust | Voice contract permits only measured/evidence-grounded statements |
| Scope exceeds deadline | Investigation + ProofPatch + replay + video outrank Supabase similarity and optional PR |

## 13. Remaining priority order

1. Run and tune the GPT-5.6 Investigator and Codex ProofPatch with project credentials.
2. JSONL recorder/replay/hybrid middleware with at least one known-good insurance run.
3. Live GPT-5.6 TimeShift and postmortem generation if the first insurance run is stable.
4. Evidence drawer, metric visualization, and proof/recovery polish.
5. Controlled hosted checkout-service with measured synthetic traffic.
6. Rotate Supabase credentials, apply both migrations, and complete one fresh-account/RLS/recovery browser run.
7. Supabase `AtlasStore` and one visible similar-incident memory if the core demo is already stable.
8. Automated clean-clone, isolation, failure, and E2E tests.
9. Hosted deployment, screenshots, video, README/submission finalization.

The detailed execution sequence and stop/go gates are in [19_FINAL_SETUP_PLAN.md](19_FINAL_SETUP_PLAN.md).
