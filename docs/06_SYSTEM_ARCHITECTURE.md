# Atlas — System Architecture

> **Implementation note (2026-07-19):** the single-process Next.js application, run-scoped bounded registry, SSE, timed replay artifacts, controlled fixture, and verifier are operational. Optional identity/GitHub code is outside the judge-critical event path. A separate hosted checkout target remains optional and unimplemented.

## High-level diagram

```
┌───────────────────────────── Browser ─────────────────────────────┐
│  Control Room UI (Next.js / shadcn/ui / Recharts)                 │
│  one EventSource ──► client-side reducer ──► every panel is a     │
│  projection of the event log (chart, feed, timeline, diff, term)  │
└───────────────▲──────────────────────────────┬────────────────────┘
                │ SSE (AtlasEvent stream)      │ POST actions
┌───────────────┴──────────────────────────────▼────────────────────┐
│                Next.js 15 (single Node process, next start)       │
│                                                                   │
│  ┌─────────────┐   ┌──────────────────┐   ┌───────────────────┐  │
│  │  Scenario    │──►│  Event Bus       │◄──│  Agent Orchestr.  │  │
│  │  Engine      │   │  (EventEmitter   │   │  (@openai/agents) │  │
│  │  virtual     │   │   → SSE fanout)  │   │  Commander ·      │  │
│  │  clock ·     │   └──────────────────┘   │  Investigator ·   │  │
│  │  seeded      │                          │  TimeShift ·      │  │
│  │  metrics ·   │   ┌──────────────────┐   │  Postmortem       │  │
│  │  logs ·      │   │  Record/Replay   │   └─────────┬─────────┘  │
│  │  deploys     │   │  layer (JSONL)   │             │            │
│  └──────┬──────┘   └──────────────────┘   ┌─────────▼─────────┐  │
│         │                                  │  ProofPatch/Verify│  │
│  ┌──────▼──────┐   ┌──────────────────┐   │  (@openai/codex-  │  │
│  │  In-memory   │   │  fixtures/       │◄──│   sdk, sandboxed) │  │
│  │  event log + │   │  checkout-service│   └───────────────────┘  │
│  │  JSON/MD     │   │  (REAL git repo) │                          │
│  └─────────────┘   └──────────────────┘                          │
└──────────────────────────────┬────────────────────────────────────┘
                               │ HTTPS
                     ┌─────────▼──────────┐
                     │  OpenAI Platform    │
                     │  GPT-5.6 (sol/terra)│
                     │  Responses API      │
                     │  + local Codex bin  │
                     └────────────────────┘
```

Hosted deployment adds two non-critical-path dependencies: a private controlled `checkout-service` container producing measured synthetic telemetry, and a Supabase `AtlasStore` adapter for durable Engineering Memory. Live events still flow through the in-process bus; persistence is asynchronous and falls back to memory.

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
2. Release Commander runs under the deploy animation → `risk.report` event.
3. Engine ramps anomaly at t+25s → threshold detector fires `incident.detected`.
4. `POST /api/investigate` → Agents SDK streamed run; every tool call / delta / handoff → bus → SSE → UI feed + timeline.
5. Optional `POST /api/counterfactual` → TimeShift agent + paired counterfactual series.
6. `POST /api/patch` → Codex thread edits `fixtures/checkout-service`; file-change events stream; Verifier resumes thread + runs real vitest; `patch.ready` + `verify.result`.
7. `POST /api/recover {apply:true}` after verification + explicit approval → engine switches metric generation to recovered mode; `scenario.recovered`.
8. Postmortem Writer streams `postmortem.delta`; document persisted to store.

## Key invariants

- **Single source of truth per run:** the `AtlasEvent` log. Every browser receives an opaque run ID and can only subscribe to or mutate that run. Replay = re-emitting the log. Recording = persisting it. UI = reducing it.
- **The AI observes only fixture data;** the world is deterministic, the reasoning is live.
- **One process.** No separate backend, no Python, no serverless — every extra process is a demo-day failure mode.
- **Every consequential action passes through a human click** (deploy, approve patch, approve recovery).
