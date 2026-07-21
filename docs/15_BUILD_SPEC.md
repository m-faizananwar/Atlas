# Atlas - Build Spec (executable reference)

Concrete, decided, buildable. Hand this to Codex. Narrative rationale lives in [PROJECT_IDEA.md](../PROJECT_IDEA.md); this file is the contract.

## Decisions (locked - do not relitigate)

| Question | Decision |
|---|---|
| App shape | ONE Next.js 15 App Router app, long-lived Node process (`next dev` / `next start`). Never serverless. |
| Language | TypeScript everywhere. Shared types between server and client. |
| Persistence | Dual adapter: bounded in-memory run store by default; optional Supabase for hosted Engineering Memory. See §Storage. |
| Transport | SSE, one `EventSource`, one event union. |
| Orchestration | `@openai/agents` (TS Agents SDK), streamed runs. |
| Patch engine | `@openai/codex-sdk`, `sandboxMode: "workspace-write"`, scoped to the fixture repo. |
| UI | Custom React components + Tailwind, dark. Reuse `prototype/styles.css` visual language; discard `prototype/app.js`. |
| Charts | Custom React/CSS/SVG visualizations. |
| Tests (fixture repo) | Native Node test runner - dependency-free, real red-to-green runs. |
| GitHub | GitHub App installation with short-lived installation tokens, signed webhooks, workspace-scoped repository metadata, and optional post-proof PR creation. |
| Access | `/demo` is public and run-isolated. `/app/*` requires a database-validated local or server-validated Supabase user; no preview bypasses. |

## The one architectural invariant

**The event log is the single source of truth. Every panel is a projection of it. Recording = persisting the log. Replay = re-emitting the log.**

If a feature can't be expressed as events appended to the log, it's designed wrong. This is what makes replay mode free instead of a parallel code path.

```
scenario engine ─┐
agent runs      ─┼─► bus.emit(runId, AtlasEvent) ─► [Map<runId, log>] ─┬─► scoped SSE ─► client reducer ─► UI
codex pipeline  ─┘                                                     └─► run-scoped JSONL recording
```

## File tree

```
atlas/
├── app/
│   ├── page.tsx                    # control room (single screen; panels swap by phase)
│   ├── layout.tsx
│   └── api/
│       ├── stream/route.ts         # GET  SSE firehose
│       ├── deploy/route.ts         # POST start scenario
│       ├── investigate/route.ts    # POST run Investigator
│       ├── counterfactual/route.ts # POST TimeShift
│       ├── patch/route.ts          # POST ProofPatch + Verifier
│       ├── recover/route.ts        # POST approved patched redeploy only
│       ├── pr/route.ts             # POST open real GitHub PR (optional)
│       └── reset/route.ts          # POST reset demo state
├── components/
│   ├── ReleaseHeader.tsx  HealthStrip.tsx  MetricChart.tsx
│   ├── FlightRecorder.tsx AgentFeed.tsx    CausalTimeline.tsx
│   ├── EvidenceDrawer.tsx TimeShiftBranch.tsx
│   ├── PatchReview.tsx    VerifyTerminal.tsx
│   └── RecoveryPanel.tsx  PostmortemView.tsx
├── lib/
│   ├── events.ts                   # AtlasEvent union  ← the contract
│   ├── bus.ts                      # EventEmitter + log + SSE fanout + recorder hook
│   ├── store.ts                    # in-memory state + artifact persistence
│   ├── scenario/
│   │   ├── engine.ts               # virtual clock, scheduler
│   │   ├── metrics.ts              # seeded deterministic series
│   │   └── flag-rollout.ts         # THE scenario definition
│   ├── agents/
│   │   ├── schemas.ts              # zod contracts (single source for types)
│   │   ├── graph.ts                # agent definitions + handoffs
│   │   ├── tools.ts                # read-only tools over fixture data
│   │   ├── codex.ts                # ProofPatch + Verifier
│   │   └── replay.ts               # record/replay middleware
│   └── github.ts                   # Octokit PR creation (optional path)
│   └── storage/                    # AtlasStore + memory/supabase adapters
├── demo-target/                    # hosted checkout-service + synthetic load source
├── supabase/migrations/            # persistent Engineering Memory schema
├── fixtures/checkout-service/      # REAL git repo, built by scripts/seed-repo.ts
├── sample-data/
│   ├── recordings/*.jsonl          # known-good runs (committed)
│   ├── incidents/*.json            # persisted incident records (committed)
│   └── postmortems/*.md            # generated postmortems (committed)
└── scripts/{seed-repo,record-run,reset-demo}.ts
```

## Storage: fast live state plus persistent memory

The live path remains in-process. Supabase is an optional persistence adapter, never a dependency between an agent and the browser:

```
agent / target / scenario → run-scoped event bus → SSE → browser
                                └─ ordered async queue → AtlasStore → Supabase (hosted)
```

1. `ATLAS_STORAGE=memory` is the default clone-and-run path and requires no credentials.
2. `ATLAS_STORAGE=supabase` with a server-only service-role key enables the implemented ordered projection of runs, events, incidents, evidence, patches, verifications, postmortems, and reusable memories. The remote acceptance gate remains pending until migrations are applied.
3. The browser never receives the service-role key; all persistent writes go through Next.js server code.
4. A Supabase failure degrades to memory mode and never interrupts SSE or the proof gate.
5. Committed JSON/Markdown fixtures remain available for repository inspection and replay.

**Shape:**

```ts
// lib/store.ts - all of it
const state = {
  events: [] as AtlasEvent[],        // the log
  incident: null as Incident | null,
  patch: null as PatchSummary | null,
  verification: null as VerifyResult | null,
};
// persistence = fs.writeFileSync of artifacts at phase boundaries
```

The executable live form is a bounded `Map<runId, RunState>` so each browser has this state independently. The map expires idle runs after two hours and retains at most 100 active runs. The Supabase adapter consumes the same events asynchronously and never delays SSE; a later matching run can recall the persisted root-cause pattern.

Supabase is useful only when the UI demonstrates cross-run memory (for example, “I remember a similar cache namespace injury”). If hosted credentials are absent, every judge workflow must remain complete.

## Data contracts

Zod schemas in `lib/agents/schemas.ts` are the single source of truth; TS types are `z.infer`. Validate at every AI boundary before state reaches the UI.

```ts
type ClaimKind = "observed" | "inferred" | "uncertain";

EvidenceRef  { id, source: "commit"|"log"|"metric_window"|"flag_event"|"deploy_event",
               label, locator }
CausalEdge   { from, to, claimKind, evidenceRefs: string[] }
RiskReport   { riskScore, level, riskFactors: [{factor, evidenceRefs}], watchlist, safeguards }
Timeline     { steps: [{time, finding, evidenceRefs}], edges: CausalEdge[],
               rootCause: {statement, confidence, evidenceRefs}, eliminated: [{suspect, why}] }
Counterfact  { premise, removedEdges, alteredTimeline, verdict: "prevented"|"reduced"|"unchanged",
               confidence, reasoning, seriesId }
PatchSummary { filesChanged, testNames, summary, blastRadius, diff }
VerifyResult { failedBefore: boolean, passedAfter: boolean, tests: [{name,status}], output }
```

**Acceptance rule, enforced in code:** `patch.ready` cannot be emitted unless `verification.failedBefore === true && verification.passedAfter === true`. The proof is a gate, not a decoration.

## Agent → engine mapping

| Stage | Engine | Model env var |
|---|---|---|
| Release Commander | GPT-5.6 structured output, no tools | `OPENAI_MODEL_FAST` |
| Investigator | GPT-5.6 + read-only tools, streamed, `maxTurns` capped | `OPENAI_MODEL_REASONING` |
| TimeShift | GPT-5.6, high effort, paired deterministic series | `OPENAI_MODEL_REASONING` |
| ProofPatch | **Codex SDK** (not an LLM handoff - an orchestrated pipeline step) | Codex local auth |
| Verifier | Codex thread resume + real `vitest` via `child_process` | - |
| Postmortem | GPT-5.6 streamed markdown | `OPENAI_MODEL_FAST` |

Reference model IDs through env vars only. Never hardcode `gpt-5.6-*` in source.

## GitHub integration

**Build:** one-way PR creation. After verification passes, "Open pull request" creates a branch, commits the patch, and opens a real PR on a real public repo, with a body containing the root cause, evidence links, and test output.

```ts
// lib/github.ts
// env: GITHUB_TOKEN (PAT, repo scope), GITHUB_REPO=owner/atlas-checkout-service
// createBranch → commitPatch → openPR(title, body) → return html_url
```

**Do NOT build:** a GitHub App (registration, OAuth, installation flow, webhook receiver, public callback URL, token refresh). It is on the project's own never-build list and it *hurts* the submission - judges would have to install an app on their own repo to test, which breaks the "testable without rebuilding" requirement.

**Degradation is mandatory:** with no `GITHUB_TOKEN`, render the PR body locally as a copyable draft. The PR step is never on the demo critical path - it's the last 10 seconds, and the demo must survive GitHub being slow or rate-limited.

**Value:** the demo ends on a clickable, real, public PR URL. That converts "the AI wrote a patch" into an artifact a judge can independently verify - for roughly an hour of work.

## Modes

| `ATLAS_MODE` | Behavior |
|---|---|
| `replay` | **Default.** Re-emit a recorded JSONL with original timing. No API key. Judge path. |
| `record` | Run live, persist the event stream to `sample-data/recordings/`. |
| `live` | Run live, no recording. |
| `hybrid` | **Stage default.** Live with per-stage timeout (Investigator 60s, Codex 90s); splice recording from the last completed stage on failure. |

## Vertical slices (each ends demonstrable)

| # | Deliverable | Acceptance |
|---|---|---|
| 1 | `next dev` runs; healthy → deploy → degraded on real seeded metrics via SSE | Repeatable 10/10 after reset |
| 2 | Flight Recorder + evidence drawer + zod schemas | Every causal edge resolves to a real evidence source |
| 3 | Investigator streaming + causal timeline | Structured output validates; no unsupported edge |
| 4 | ProofPatch + Verifier red→green | Test genuinely fails before, passes after |
| 5 | TimeShift branch (one curated intervention) | Deterministic divergence on same seed |
| 6 | Recovery approval + postmortem | Full flow inside video budget |
| 7 | Replay recording, reset script, README, optional PR | Fresh clone runs with no API key |
| 8 | Hosted checkout target + synthetic traffic | Atlas detects measured target degradation and measured recovery |
| 9 | Optional Supabase Engineering Memory | Restart preserves incident/postmortem; outage falls back to memory |

Slice 4 before slice 5: the verified patch is the differentiator; TimeShift is the garnish. If time runs out, a demo with red→green proof and no counterfactual still wins; the reverse does not.
