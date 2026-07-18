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

The complete product spec lives in [`docs/`](docs/):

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
| 07 | [API Spec](docs/07_API_SPEC.md) | — | [Competitive Landscape](docs/COMPETITIVE-LANDSCAPE.md) · [Decision Log](docs/DECISION-LOG.md) |

## AI stack

- **GPT-5.6** (Responses API via the OpenAI Agents SDK, TypeScript): release risk prediction, causal investigation with tools, TimeShift counterfactual reasoning, postmortem generation — all structured outputs, all streamed.
- **Codex** (`@openai/codex-sdk`, sandboxed `workspace-write`): generates the fix and its regression tests against the seeded repo, inside the product. Codex also built the app itself — see the [build log](docs/10_BUILD_LOG.md) and the `/feedback` session ID in our submission.
- **Deterministic scenario engine**: virtual clock + seeded metrics + a real git fixture repo. The AI's *reasoning* is live; the world it observes is reproducible. Synthetic telemetry is always labeled.

## Getting started

> Implementation lands during Build Week (see [daily milestones](docs/13_HACKATHON_STRATEGY.md)). The commands below are the target contract.

```bash
cp .env.example .env.local     # add OPENAI_API_KEY for live mode — or don't:
npm install
ATLAS_MODE=replay npm run dev  # full demo experience, no API key required
```

- `ATLAS_MODE=replay` — judges' mode: streams recorded AI runs with realistic pacing; zero network.
- `ATLAS_MODE=live` — real GPT-5.6 + Codex calls against the seeded scenario.
- `npm run demo:reset` — reset the scenario between runs.

A static design prototype of the control room is in [`prototype/`](prototype/) — open `prototype/index.html` directly.

## Demo

📺 YouTube demo: *(link lands Jul 21)* · Demo scenario: deploy `checkout-service v2.8.0` (cache migration + `cache_v2` flag) → latency spike → investigation → counterfactual → verified patch → recovery.

## Honesty & attribution

Synthetic telemetry is labeled synthetic. Codex is a build collaborator, not a substitute for product judgment — decisions are logged in [docs/DECISION-LOG.md](docs/DECISION-LOG.md) and the [build log](docs/10_BUILD_LOG.md). No secrets in the repo; `.env.local` is gitignored.

## License

MIT — see [LICENSE](LICENSE).
