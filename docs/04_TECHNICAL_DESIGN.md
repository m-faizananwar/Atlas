# Atlas - Technical Design Document (TDD)

*Derived from stack research (July 2026). Companion docs: [05_AGENT_ARCHITECTURE.md](05_AGENT_ARCHITECTURE.md), [06_SYSTEM_ARCHITECTURE.md](06_SYSTEM_ARCHITECTURE.md), [07_API_SPEC.md](07_API_SPEC.md).*

> **Implementation note (2026-07-20):** replay is the verified public default and emits committed timed JSONL artifacts through the same run-scoped event bus as live execution. The Agents SDK Investigator and Codex ProofPatch adapters passed a strict no-fallback live insurance run: 39 events in 65.3 seconds with evidence-linked investigation, Codex patch, red-to-green proof, recovery, and postmortem. Replay narration remains explicitly recorded/seeded; its sandbox test execution is live.

## Summary

A **single Next.js 15 App Router app** (one process, one language, TypeScript everywhere) containing:

1. A **deterministic scenario engine** owning a virtual clock, seeded PRNG metrics, canned logs, and deploy lifecycle events.
2. An **OpenAI Agents SDK (TS) Investigator** whose streamed progress and Zod-validated evidence result are forwarded over **SSE** to the dashboard. Seeded Release Commander, deterministic TimeShift, verifier, recovery, and postmortem stages share the same typed event contract.
3. A **real local git fixture repo** (`fixtures/checkout-service`) that the Investigator reads with real `git show` and that **Codex (via `@openai/codex-sdk`)** patches and tests in a sandbox.

**The honesty split:** in live mode, GPT-5.6's investigation is real model output over deterministic fixture evidence and Codex performs the source repair. In replay mode, committed validated agent events are re-streamed with zero network while the red-to-green test still executes for real. Seeded risk, TimeShift, recovery, and postmortem are deterministic in both paths and are never described as live model output.

## Stack decisions

| Concern | Choice | Rationale |
|---|---|---|
| Framework | Next.js 15 App Router, run locally via `next start` | UI + API in one codebase; must be a long-lived Node process anyway (Codex SDK drives a local binary). **Never deploy to serverless** - SSE + local Codex both break. |
| Language | TypeScript everywhere | `@openai/agents`, `@openai/codex-sdk`, and the UI share one `AtlasEvent` discriminated union. |
| Models | `gpt-5.6` for the live Investigator; Codex SDK for live ProofPatch | The submitted public path uses deterministic replay. Live Counterfactual, risk, and postmortem agents remain future work. |
| Orchestration | `@openai/agents` (TS Agents SDK) with handoffs + `stream: true` | `run_item_stream_event`s (tool_called, tool_output, handoff_occurred) map 1:1 onto the live investigation feed. Built-in tracing dashboard = extra judge evidence of real multi-agent work. |
| Codegen | `@openai/codex-sdk`: `startThread({workingDirectory: FIXTURE_REPO, sandboxMode: "workspace-write"})`, `thread.runStreamed(prompt)`, `outputSchema` for the machine-readable patch summary, thread resume for the Verifier | Real agentic patching with streamed file-change events. Docs explicitly bless embedding Codex in CI/internal tools - our use is legitimate, not a hack. |
| Transport | SSE (`ReadableStream` route handler + in-process EventEmitter bus) | One `EventSource`, auto-reconnect, trivially replayable. No WebSocket server to babysit. |
| Storage | Run-scoped in-memory event logs on the critical path; SQLite local identity/GitHub metadata; optional Supabase hosted persistence | Concurrent browsers are isolated by opaque run ID. Database persistence never blocks the judge journey. |
| Source authorization | GitHub App OAuth-first installation + installation tokens + signed webhooks | Repository URLs are identifiers, not credentials. Selected repositories persist per workspace and uninstall immediately revokes sync state. |
| UI | Custom React components + Tailwind, dark theme (visual system from `/prototype`) | Production-shaped ops-console without an unused component dependency. |
| Charts | Custom React/CSS/SVG visualizations | The "chart heals itself" recovery moment without Recharts. |
| Diff view | Purpose-built unified-diff presentation | Patch reveal moment with controlled fixture content. |

## The scenario engine (deterministic heart)

`lib/scenario/engine.ts`:

- **Virtual clock:** demo starts at `T0 = now`; all fixture timestamps are `T0 + offset`. Every run looks live but is identical in shape.
- **Scenario file** `lib/scenario/scenarios/flag-rollout.ts` - single source of truth:
  - `t+0s` - Deploy `v2.8.0` (3 commits: cache migration, flag `cache_v2`/`express-checkout-v2` enable, an innocuous refactor).
  - `t+0–25s` - pipeline stages stream (build → canary → live); metrics nominal (seeded noise, fixed seed).
  - `t+25s` - anomaly ramp: p95 latency 240ms → 840ms+; checkout errors 0.2% → 7.8%; canned `TimeoutError` log lines begin.
  - `t+45s` - threshold detector (plain code, NOT AI) fires `incident.detected`.
- **Metrics generator:** pure function `(seriesId, virtualTime, seed) → point` - charts, agent tools, and the counterfactual all read the same numbers. Counterfactual series = same generator with the anomaly term zeroed.
- **Fixture repo is a REAL git repo** built by `scripts/seed-repo.ts` (~15 commits of plausible history + the 3 deploy commits). Real `git log`/`git show` output makes evidence links credible, and Codex needs a real working tree anyway. The planted bug must have an obvious ~10-line fix with an existing similar test to pattern-match, so Codex converges fast and consistently. Include an `AGENTS.md` inside the fixture repo steering Codex.

## Record/replay (day-1 feature, not a patch)

Middleware around every agent/Codex runner:

- `ATLAS_MODE=record` - run live, persist the full `AtlasEvent` stream as JSONL (with inter-event timing) to `sample-data/recordings/`.
- `ATLAS_MODE=replay` - re-emit a recording with original pacing, token deltas included. Indistinguishable from live; needs no API key (judge-friendly).
- `ATLAS_MODE=hybrid` - stage default: run live with per-step timeouts (Investigator 60s, Codex 90s); on timeout/error, splice the recording in mid-run from the last completed step.

Ship the repo with 3 known-good recordings. `scripts/reset-demo.ts` resets fixture repo (`git reset --hard <seed-tag> && git clean -fd`), wipes state, clears the bus - bound to a hidden hotkey between takes.

## Codex invocation (ProofPatch/Verifier core)

```ts
const codex = new Codex({ apiKey: process.env.CODEX_API_KEY || process.env.OPENAI_API_KEY });
const thread = codex.startThread({
  workingDirectory: FIXTURE_REPO,
  sandboxMode: "workspace-write",
  approvalPolicy: "never",
  networkAccessEnabled: false,
});
const { events } = await thread.runStreamed(patchPrompt);
for await (const ev of events) bus.emit(mapCodexEvent(ev));
// Atlas then independently enforces a file allowlist and runs the immutable
// incident regression test. Recovery remains locked unless it failed before
// and passes after the Codex change.
```

The patch prompt scopes tightly to the existing failing regression test and one allowlisted source file. It explicitly forbids editing, deleting, skipping, or weakening tests and forbids adding dependencies.

## Error handling & risks

| Risk | Mitigation |
|---|---|
| API/network dies on stage | hybrid mode splices recordings mid-run; replay mode for the actual recording session |
| Codex slow/weird patch | Codex-friendly planted bug + tight prompt + fixture `AGENTS.md`; tier-1 fallback: replay recorded Codex stream, `git apply` recorded diff, run REAL tests (verification stays honest); tier-2: `codex exec` CLI; tier-3: canned diff + live tests |
| Investigator wanders | small tool surface, structured output schema, `maxTurns` cap, hybrid catch |
| State drift between runs | `reset-demo` script, run religiously |
| SSE buffering | local `next start`, `no-cache`, immediate flush, 15s heartbeats |
| Codex auth on demo machine | log in days early; pin CLI/SDK versions in `package.json` |
| Rate limits during rehearsal | `terra` in dev; `sol` only for recordings + stage; prompt caching |

## Build order (3–4 days)

- **Day 1:** scenario engine + fixture repo + SSE bus + skeleton UI. *(Demo already shows deploy → incident.)*
- **Day 2:** Investigator agent + streaming feed + charts + causal timeline. *(Demo is 70% compelling here - minimum shippable cut.)*
- **Day 3:** Codex ProofPatch + Verifier + postmortem + record/replay + TimeShift.
- **Day 4:** polish, recordings, screenshots, video, README, submission. **No new features.**
- **Cut order if behind:** counterfactual free-text (keep curated chips) → Release Commander live call (static risk card) → never the Investigator or the patch beat.
