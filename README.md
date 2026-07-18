# Atlas

> **The AI Operating System for Software Delivery.** Deploy. Break. Watch AI investigate, prove a fix, and recover — in minutes, with evidence.

*OpenAI Build Week 2026 — Developer Tools track. Built with Codex and GPT-5.6.*

## What is Atlas?

Atlas connects release risk, deployment evidence, incident investigation, counterfactual analysis, verified remediation, recovery, and learning in one supervised workflow. It reconstructs evidence-linked causal timelines, explores "what-if" branches, and uses a red-to-green regression test to prove a proposed patch before recovery.

The engineer supervises. Not debugs.

## The five pillars (one story, five stages)

| Stage | Pillar | What it does |
|---|---|---|
| Before deploy | **Release Commander** | Predicts deployment risk from the diff, migration surface, and flag changes |
| During deploy | **Flight Recorder** | Records every deployment event with timestamps and evidence |
| Incident | **Production Investigator + TimeShift** | Reconstructs the causal timeline; simulates counterfactual timelines ("what if the flag was never enabled?") |
| Remediation | **ProofPatch** | Codex generates a scoped patch + regression tests, verified in a sandbox before human review |
| After | **Engineering Memory** | Explains *why* with evidence; writes the postmortem |

## Why it's different

Existing projects each close two or three arcs of this loop, and consistently miss the same two. The Argo Rollouts self-healing demos close deploy → detect → rollback → PR, but never gate on a proven fix and never predict risk. Aurora closes investigate → RCA → PR → postmortem, but never touches rollout state or verifies its patch. OpenAI's own Aardvark reproduces-then-patches — from a commit, never from production telemetry.

Atlas closes all six arcs with a **verification gate between the fix and the redeploy**, and adds a counterfactual branch we could not find offered against a real incident anywhere. Test-first repair is well established *from written issues* (SWE-bench grades on it); deriving the reproducing test from a **production telemetry anomaly** is the part that isn't. Full prior-art accounting, including what refutes our earlier claims: [competitive analysis §F](docs/COMPETITIVE-LANDSCAPE.md) · [project blueprint](PROJECT_IDEA.md).

## Documentation

The complete product spec lives in [`docs/`](docs/). Use the [documentation index](docs/README.md) for the full map.

Start with **[PROJECT_IDEA.md](PROJECT_IDEA.md)** for the consolidated idea, workflow, architecture, competition, MVP, and current-repository assessment.

| # | Document | # | Document |
|---|---|---|---|
| 00 | [Vision](docs/00_VISION.md) | 08 | [UI/UX Spec](docs/08_UI_UX.md) |
| 01 | [Product Pitch](docs/01_PRODUCT_PITCH.md) | 09 | [Demo Script](docs/09_DEMO_SCRIPT.md) |
| 02 | [PRD](docs/02_PRD.md) | 10 | [Build Log](docs/10_BUILD_LOG.md) |
| 03 | [Feature Spec](docs/03_FEATURE_SPEC.md) | 11 | [Judging Strategy](docs/11_JUDGING_STRATEGY.md) |
| 04 | [Technical Design](docs/04_TECHNICAL_DESIGN.md) | 12 | [Submission Checklist](docs/12_SUBMISSION.md) |
| 05 | [Agent Architecture](docs/05_AGENT_ARCHITECTURE.md) | 13 | [Hackathon Strategy](docs/13_HACKATHON_STRATEGY.md) |
| 06 | [System Architecture](docs/06_SYSTEM_ARCHITECTURE.md) | 14 | [User Journey](docs/14_USER_JOURNEY.md) |
| 07 | [API Spec](docs/07_API_SPEC.md) | 15 | [Build Spec](docs/15_BUILD_SPEC.md) |
| 16 | [System Persona](docs/16_SYSTEM_PERSONA.md) | 17 | [Hosted Demo & Testing](docs/17_HOSTED_DEMO_AND_TESTING.md) |
| 18 | [Project Status Report](docs/18_PROJECT_STATUS_REPORT.md) | 19 | [Final Setup Plan](docs/19_FINAL_SETUP_PLAN.md) |
| — | [Competitive Landscape](docs/COMPETITIVE-LANDSCAPE.md) | — | [Decision Log](docs/DECISION-LOG.md) |

## Current build status

The app is now runnable as a **deterministic replay MVP**. It streams the entire demo flow through real Next.js API/SSE endpoints with no API key: deploy → incident → investigation → TimeShift → ProofPatch → a real fixture red-to-green verification → operator-approved recovery → postmortem.

The user-facing results and telemetry are intentionally seeded and labeled synthetic. The candidate patch is deterministic in this slice, but it is applied to a temporary copy of `fixtures/checkout-service` and verified with a real native Node test that fails before and passes after. The replay adapters establish the exact contracts where live GPT-5.6 and Codex SDK runners will be connected; do not describe the current replay text or patch as live model output until those adapters are enabled and recorded.

Every browser receives an opaque run ID and its own bounded in-memory event log. Multiple judges can use the same running instance without seeing or resetting one another's incident stream; a judge running a fresh clone is isolated by process as well.

The final hosted judge path runs Atlas beside a controlled `checkout-service` target receiving real synthetic requests. Supabase optionally persists Engineering Memory across runs; the event stream and no-key local replay remain independent of the database. See [Hosted Demo and Final Testing](docs/17_HOSTED_DEMO_AND_TESTING.md).

## Atlas as a living software system

Atlas gives a software system an evidence-grounded operational persona: telemetry is its senses, the event bus its nervous system, agent orchestration its brain, Engineering Memory its memory, ProofPatch and verification its immune response, and approval-gated actions its hands. When the system is hurt it says what signal breached and asks for the next permission; it never invents feelings, hides uncertainty, or acts without approval. See [System Persona](docs/16_SYSTEM_PERSONA.md).

## Planned live AI stack

- **GPT-5.6** (Responses API via the OpenAI Agents SDK, TypeScript): release risk prediction, causal investigation with tools, TimeShift counterfactual reasoning, postmortem generation — all structured outputs, all streamed.
- **Codex** (`@openai/codex-sdk`, sandboxed `workspace-write`): will generate the fix and its regression tests against the seeded repo, inside the product. Codex is also being used to build the app — see the [build log](docs/10_BUILD_LOG.md) and add the primary `/feedback` session ID before submission.
- **Deterministic scenario engine**: virtual clock + seeded metrics + a real git fixture repo. The AI's *reasoning* is live; the world it observes is reproducible. Synthetic telemetry is always labeled.

## Getting started

**No API key required.** The full loop runs on seeded fixtures.

```bash
npm install
npm run dev
```

Open **http://localhost:3000** for the landing page, or **/demo** for the control room.

### Running the demo

1. **Deploy release** — v2.8.0 ships a cache migration and enables `cache_v2`.
2. Metrics degrade; Atlas opens an incident (deterministic threshold code, not AI).
3. **Investigate incident** — streamed investigation steps, then the causal timeline.
4. **Ask TimeShift** — the counterfactual branch: what if the flag had stayed off?
5. **Generate ProofPatch** — the regression test runs for real in a temporary sandbox:
   it **fails** on the unpatched fixture, then **passes** on the patched one.
6. **Approve patched redeploy** — recovery, then the postmortem.
7. **Reset demo** (top right) — returns to a clean, reproducible starting state.

`npm run build && npm start` for a production build.

### What is real vs. seeded

| Real | Seeded |
|---|---|
| The git fixture repo (`fixtures/checkout-service`) | Metrics, logs, deploy events |
| The regression test, executed in a temp sandbox | Anomaly onset and detection |
| The red→green gate — `verify.result` requires both | Agent narration (replay data) |

Synthetic telemetry is labelled as such in the interface. Live GPT-5.6 and Codex
adapters are wired behind the same event contract but are **not** presented as complete
— see [docs/15_BUILD_SPEC.md](docs/15_BUILD_SPEC.md). A static design prototype of the
original concept is in [`prototype/`](prototype/).

## Demo

📺 YouTube demo: *(link lands Jul 21)* · Demo scenario: deploy `checkout-service v2.8.0` (cache migration + `cache_v2` flag) → latency spike → investigation → counterfactual → verified patch → recovery.

## Honesty & attribution

Synthetic telemetry is labeled synthetic. Codex is a build collaborator, not a substitute for product judgment — decisions are logged in [docs/DECISION-LOG.md](docs/DECISION-LOG.md) and the [build log](docs/10_BUILD_LOG.md). No secrets in the repo; `.env.local` is gitignored.

## License

MIT — see [LICENSE](LICENSE).
