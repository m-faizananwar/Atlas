# Atlas documentation index

This directory is the product and delivery source of truth. Start with the three highlighted handoff documents, then use the numbered specifications for implementation detail.

## Start here

| Document | Purpose |
|---|---|
| [Project idea](../PROJECT_IDEA.md) | Canonical product definition, differentiation, workflow, and scope |
| [Project status report](18_PROJECT_STATUS_REPORT.md) | What exists now, what is planned, architecture, risks, and readiness |
| [Final setup plan](19_FINAL_SETUP_PLAN.md) | Exact path from fresh clone to hosted judge demo and submission |
| [Hosted demo and testing](17_HOSTED_DEMO_AND_TESTING.md) | Hosted target topology, Supabase role, security, and acceptance matrix |
| [Professional MVP and auth](20_PROFESSIONAL_MVP_AND_AUTH.md) | Account routes, Supabase setup, protected workspace, and verification matrix |
| [GitHub App setup](21_GITHUB_APP_SETUP.md) | Real repository authorization, persistence, webhooks, and uninstall lifecycle |
| [ProofPatch security](22_PROOFPATCH_SECURITY.md) | Real-repository container boundary, supported commands, cleanup, and smoke test |
| [Deployment runbook](23_DEPLOYMENT.md) | Render Blueprint, permanent URLs, secret boundary, and hosted release gate |

## Product

| # | Document |
|---|---|
| 00 | [Vision](00_VISION.md) |
| 01 | [Product pitch](01_PRODUCT_PITCH.md) |
| 02 | [Product requirements](02_PRD.md) |
| 03 | [Feature specification](03_FEATURE_SPEC.md) |
| 14 | [User journey and wow moments](14_USER_JOURNEY.md) |
| 16 | [System persona and active intelligence](16_SYSTEM_PERSONA.md) |

## Engineering

| # | Document |
|---|---|
| 04 | [Technical design](04_TECHNICAL_DESIGN.md) |
| 05 | [Agent architecture](05_AGENT_ARCHITECTURE.md) |
| 06 | [System architecture](06_SYSTEM_ARCHITECTURE.md) |
| 07 | [API and event specification](07_API_SPEC.md) |
| 08 | [UI/UX specification](08_UI_UX.md) |
| 15 | [Executable build specification](15_BUILD_SPEC.md) |
| 17 | [Hosted demo and final testing](17_HOSTED_DEMO_AND_TESTING.md) |
| 20 | [Professional MVP, authentication, and workspaces](20_PROFESSIONAL_MVP_AND_AUTH.md) |
| 21 | [GitHub App setup and lifecycle](21_GITHUB_APP_SETUP.md) |
| 22 | [ProofPatch real-repository security boundary](22_PROOFPATCH_SECURITY.md) |
| 23 | [Render deployment and hosted release gate](23_DEPLOYMENT.md) |

## Hackathon delivery

| # | Document |
|---|---|
| 09 | [Three-minute demo script](09_DEMO_SCRIPT.md) |
| 10 | [Build log](10_BUILD_LOG.md) |
| 11 | [Judging strategy](11_JUDGING_STRATEGY.md) |
| 12 | [Submission checklist](12_SUBMISSION.md) |
| 13 | [Hackathon scope and milestones](13_HACKATHON_STRATEGY.md) |
| — | [Competitive landscape](COMPETITIVE-LANDSCAPE.md) |
| — | [Decision log](DECISION-LOG.md) |

## Status language

- **Implemented:** exists in the runnable application and has been exercised.
- **Scaffolded:** contracts/schema/files exist, but the end-to-end capability is not connected.
- **Planned:** specified only; do not describe it as working in the README, video, or Devpost submission.
- **Submission-ready:** implemented, tested from a clean environment, documented, and demonstrated inside the video budget.

## Verified snapshot — 2026-07-19

- `npm run check` covers lint, unit/contract tests, production build, and TypeScript.
- Ten consecutive no-key HTTP/SSE replay journeys passed, including evidence validation, real red-to-green verification, approval gating, recovery, and postmortem.
- Live GPT-5.6 and Codex adapters are implemented but not credential-verified; public claims must retain that qualifier.
- Documents 00–16 describe product intent and contracts. Documents 17–23 describe delivery and optional professional extensions. Document 13 remains the hackathon scope authority.
