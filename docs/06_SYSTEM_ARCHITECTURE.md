# Atlas — System Architecture

> **Implementation note (2026-07-19):** the single-process Next.js application, run-scoped bounded registry, SSE, timed replay artifacts, controlled fixture, and verifier are operational. Optional identity/GitHub code is outside the judge-critical event path. A separate hosted checkout target remains optional and unimplemented.

## High-level diagram

```
Browser: custom React/Tailwind Control Room
  ├─ EventSource ◄──────── run-scoped AtlasEvent bus
  └─ same-origin actions ─► Next.js 15 long-lived Node process
                              ├─ deterministic scenario + recordings
                              ├─ GPT-5.6 Investigator (@openai/agents)
                              ├─ Codex ProofPatch (@openai/codex-sdk)
                              ├─ immutable native Node proof test
                              ├─ temporary checkout-service fixture copy
                              └─ bounded Map<runId, RunState>

Private workspace (/app/*)
  └─ validated local SQLite or Supabase identity
       └─ workspace + GitHub App installation metadata
```

The current deployable container keeps incident state in memory and uses the committed checkout fixture. A private measured `checkout-service` target and Supabase Engineering Memory adapter are documented future extensions. Configured Supabase currently serves hosted identity/workspace/GitHub metadata; live incident events remain in the in-process bus.

## Repository layout

```
atlas/
├── app/                          # Next.js App Router (UI + API in one)
│   ├── (dashboard)/
│   │   ├── page.tsx              # control room / deploy screen
│   │   ├── incident/[id]/page.tsx
│   │   └── postmortem/[id]/page.tsx
│   └── api/
│       ├── deploy/route.ts       # POST — trigger scenario
│       ├── stream/route.ts       # GET  — SSE firehose
│       ├── investigate/route.ts
│       ├── counterfactual/route.ts
│       ├── patch/route.ts        # Codex patch+verify pipeline
│       └── recover/route.ts       # approved patched redeploy only
├── components/                   # AgentFeed, MetricChart, TimelineCard,
│                                 # DiffViewer, EvidenceChip, ...
├── lib/
│   ├── scenario/                 # engine.ts, scenarios/flag-rollout.ts, metrics.ts
│   ├── agents/                   # graph.ts, tools.ts, codex.ts, replay.ts
│   ├── bus.ts                    # EventEmitter → SSE fan-out
│   └── store.ts
├── fixtures/checkout-service/    # REAL git repo (built by scripts/seed-repo.ts)
├── sample-data/
│   ├── recordings/               # cached AI runs (JSONL event streams)
│   └── logs/
├── scripts/
│   ├── seed-repo.ts
│   ├── record-run.ts
│   └── reset-demo.ts
├── prototype/                    # static HTML/CSS design prototype (reference)
├── docs/                         # this documentation suite
└── .env.example                  # OPENAI_API_KEY, ATLAS_MODE=live|replay|hybrid
```

## Data flow (one incident lifecycle)

1. `POST /api/deploy` → scenario engine starts virtual clock, streams `deploy.status` + `metrics.tick` + `logs.line`.
2. The seeded Release Commander stage emits the risk card during deploy.
3. Engine ramps anomaly at t+25s → threshold detector fires `incident.detected`.
4. `POST /api/investigate` → Agents SDK streamed run; every tool call / delta / handoff → bus → SSE → UI feed + timeline.
5. Optional `POST /api/counterfactual` → deterministic TimeShift recording + paired counterfactual series.
6. `POST /api/patch` → live Codex or replay candidate edits a temporary fixture copy; Atlas runs the same native Node test red-to-green; `patch.ready` + `verify.result`.
7. `POST /api/recover {apply:true}` after verification + explicit approval → engine switches metric generation to recovered mode; `scenario.recovered`.
8. Recovery emits a deterministic `postmortem.ready` artifact. Full generated document persistence remains future work.

## Key invariants

- **Single source of truth per run:** the `AtlasEvent` log. Every browser receives an opaque run ID and can only subscribe to or mutate that run. Replay = re-emitting the log. Recording = persisting it. UI = reducing it.
- **The AI observes only fixture data;** the world is deterministic. GPT/Codex are live only in live/hybrid mode; replay is explicitly recorded/seeded.
- **One process.** No separate backend, no Python, no serverless — every extra process is a demo-day failure mode.
- **Every consequential action passes through a human click** (deploy, approve patch, approve recovery).
