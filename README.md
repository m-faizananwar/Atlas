# Atlas

[![License](https://img.shields.io/badge/License-MIT-green)](https://github.com/m-faizananwar/Atlas/blob/main/LICENSE) ![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white) ![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white) ![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?logo=tailwindcss&logoColor=white) ![Supabase](https://img.shields.io/badge/Supabase-Auth-3FCF8E?logo=supabase&logoColor=white) ![OpenAI](https://img.shields.io/badge/OpenAI-GPT--5.6%20%2B%20Codex-412991?logo=openai&logoColor=white) ![SQLite](https://img.shields.io/badge/SQLite-identity-003B57?logo=sqlite&logoColor=white) ![Docker](https://img.shields.io/badge/Docker-ready-2496ED?logo=docker&logoColor=white)

> **The AI Operating System for Software Delivery.** Deploy. Break. Watch AI investigate, prove a fix, and recover - in minutes, with evidence.

*OpenAI Build Week 2026 - Developer Tools track. Built with Codex and GPT-5.6.*

## What is Atlas?

Atlas connects release risk, deployment evidence, incident investigation, counterfactual analysis, verified remediation, recovery, and learning in one supervised workflow. It reconstructs evidence-linked causal timelines, explores "what-if" branches, and uses a red-to-green regression test to prove a proposed patch before recovery.

The engineer supervises. Not debugs.

## See it live

- **Sandbox (no account):** [147-224-166-107.nip.io/demo](https://147-224-166-107.nip.io/demo) - click *Deploy* and watch the whole loop with real GPT-5.6 and real Codex.
- **Proof it repairs real code:** [Flowra PR #2](https://github.com/m-faizananwar/Flowra/pull/2) - ProofPatch cloned an actual production app, reproduced a real build failure, let Codex fix it, and opened this pull request **only after a genuine red-to-green proof**.
- **Full workspace:** the authenticated features — Release Commander, ProofPatch, the Infrastructure Architect, Engineering Memory — run against a GitHub repository you connect yourself. Create an account at `/signup`, authorize a repository, and Atlas builds its workspace automatically.

> The shared evaluation account used during Build Week judging has been retired. Run the
> authenticated features on your own account and your own repository — [Getting started](#getting-started)
> takes about five minutes.

### The closed loop

```mermaid
flowchart LR
    D[Deploy] --> I[Incident detected]
    I --> V[Investigate<br/>live GPT-5.6, evidence-grounded]
    V --> T[TimeShift<br/>counterfactual]
    T --> P[ProofPatch<br/>Codex repair]
    P --> G{Red to green<br/>proof?}
    G -- no --> P
    G -- yes --> R[Recover<br/>human approval]
    R --> M[Engineering Memory<br/>chat + graph]
    M -.->|informs next| D
```

### What makes it different: the proof gate

Recovery is **structurally locked** until a fix is proven - the same command must fail before the patch and pass after, in an isolated container. Nothing else in this space gates the ship on a proof.

```mermaid
sequenceDiagram
    participant A as Atlas
    participant C as Container (isolated)
    participant X as Codex
    A->>C: clone repo, run test command
    C-->>A: FAILS (red - reproduced)
    A->>X: repair the source only
    X-->>A: patch (tests untouched)
    A->>C: re-run the same command
    C-->>A: PASSES (green - proven)
    A->>A: only now unlock recovery / open PR
```

## The five pillars (one story, five stages)

| Stage | Pillar | What it does |
|---|---|---|
| Before deploy | **Release Commander** | Reads a connected repository and predicts where it will break first - code quoted, failure mechanism, and the alert you'd see - then **proves reproducible findings into reviewed, red-to-green draft pull requests** (a derived test must fail, a source-only fix must make it pass, and an adversarial reviewer must sign off, or nothing ships) |
| During deploy | **Flight Recorder** | Reads real GitHub deployments, releases, tags, branches, pull requests, and CI (Actions) runs - plus the timeline of a supervised incident |
| Incident | **Production Investigator + TimeShift** | Reconstructs the causal timeline; simulates counterfactual timelines ("what if the flag was never enabled?") |
| Remediation | **ProofPatch** | Codex generates a scoped patch against an immutable incident-specific regression test, verified red-to-green before human review - on real npm/pnpm/yarn repositories, opening a PR only after the proof |
| After | **Engineering Memory** | Preserves the evidence-linked incident record, and lets you *talk to* your repository's history (semantic chat + graph over commits, PRs, incidents, repairs, and the team chats you upload) |

Alongside the loop, **Infrastructure Architect** applies the same contract to deployment: it reads the repository, writes and validates Terraform in a credential-less container, and policy-checks it for data loss, exposure, spend, and privilege - but stops at a *reviewed plan you own*. It never applies and never opens a PR, because whether an apply *updates* or *replaces* a database depends on Terraform state Atlas cannot see.

## Why it's different

Existing projects each close two or three arcs of this loop, and consistently miss the same two. The Argo Rollouts self-healing demos close deploy → detect → rollback → PR, but never gate on a proven fix and never predict risk. Aurora closes investigate → RCA → PR → postmortem, but never touches rollout state or verifies its patch. OpenAI's own Aardvark reproduces-then-patches - from a commit, never from production telemetry.

Atlas demonstrates all six arcs with a **verification gate between the fix and the redeploy**, and adds a counterfactual branch we did not find composed into the same shipping workflow. Test-first repair is well established; our MVP does not claim dynamic test generation. Its defensible contribution is carrying one incident-specific behavioral oracle, evidence record, repair, and human recovery decision through one continuous interface. Full prior-art accounting: [competitive analysis §F](docs/COMPETITIVE-LANDSCAPE.md) · [project blueprint](PROJECT_IDEA.md).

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
| 20 | [Professional MVP & Auth](docs/20_PROFESSIONAL_MVP_AND_AUTH.md) | - | [Competitive Landscape](docs/COMPETITIVE-LANDSCAPE.md) |
| 21 | [GitHub App Setup](docs/21_GITHUB_APP_SETUP.md) | 22 | [ProofPatch Security](docs/22_PROOFPATCH_SECURITY.md) |
| 23 | [Deployment Runbook](docs/23_DEPLOYMENT.md) | - | [Render Blueprint](render.yaml) |
| - | [Decision Log](docs/DECISION-LOG.md) | - | [Build Log](docs/10_BUILD_LOG.md) |

## Current build status

Atlas has two deliberate security zones: a **private product workspace** at `/app` requiring a validated account, and a **public evaluation sandbox** at `/demo`. A persistent SQLite identity provider makes signup/sign-in work immediately during local MVP development; configured hosted environments use Supabase Auth and RLS. Both providers create real accounts and server-validated sessions-neither is a workspace bypass. New accounts begin with no workspace or fabricated operational data. After GitHub proves access, Atlas creates one isolated workspace per selected repository. The sandbox streams the deterministic scenario without an account but never grants workspace access.

The authenticated workspace is a complete product shell rather than a static dashboard. Overview, Deployments, Incidents, Repositories, Engineering Memory, Settings, and the control room are protected routes. Repository connections and workspace settings persist through the active data provider, incident and deployment records are inspectable, and every visible primary action leads to a working surface.

Repository authorization uses a real GitHub App flow: OAuth state/PKCE, official installation and repository selection, installation ownership verification, durable SQLite/Supabase records, signed idempotent webhooks, and automatic unsync when repository access is removed or the App is uninstalled. The built-in checkout fixture remains clearly labelled synthetic. App registration and credentialed GitHub testing require the one-time operator steps in [GitHub App Setup](docs/21_GITHUB_APP_SETUP.md).

The authenticated Repositories page also exposes the real product wedge: select an authorized Node.js repository and its test command, then Atlas clones it with a short-lived installation token, reproduces the failure in a disposable container, lets Codex repair only the temporary working tree, reruns the identical test without network access, and optionally opens a PR only after a red-to-green proof. The supported commands and isolation boundary are documented in [ProofPatch Security](docs/22_PROOFPATCH_SECURITY.md).

The operational workflow is a runnable replay MVP through real Next.js API/SSE endpoints: deploy → incident → investigation → deterministic TimeShift → ProofPatch → real fixture red-to-green verification → operator-approved recovery → postmortem-ready artifact. Live/hybrid mode uses GPT-5.6 for the Investigator and Codex for ProofPatch; the other named stages remain deterministic.

The target telemetry is intentionally seeded and labeled synthetic. In replay mode, the investigation and candidate patch are deterministic, but the patch is applied to a temporary copy of `fixtures/checkout-service` and verified with a real native Node test that fails before and passes after. In live or hybrid mode, the Agents SDK investigator reads controlled evidence tools and Codex repairs a fresh Git sandbox. A strict no-fallback live insurance run passed on Jul 20: 39 streamed events in 65.3 seconds, evidence-linked investigation, Codex patch, red-to-green proof, recovery, and postmortem.

Every browser receives an opaque run ID and its own bounded in-memory event log. Multiple judges can use the same running instance without seeing or resetting one another's incident stream; a judge running a fresh clone is isolated by process as well.

The verified deployable judge path is the single Atlas container in deterministic replay mode. A separate measured `checkout-service` target is a documented post-MVP topology, not part of the current build. Supabase is intended to own hosted account/workspace/GitHub metadata once migrations are applied; the event stream and no-key replay remain independent of it. See [Professional MVP & Auth](docs/20_PROFESSIONAL_MVP_AND_AUTH.md) and [Hosted Demo and Final Testing](docs/17_HOSTED_DEMO_AND_TESTING.md).

## Atlas as a living software system

Atlas gives a software system an evidence-grounded operational persona: telemetry is its senses, the event bus its nervous system, agent orchestration its brain, Engineering Memory its memory, ProofPatch and verification its immune response, and approval-gated actions its hands. When the system is hurt it says what signal breached and asks for the next permission; it never invents feelings, hides uncertainty, or acts without approval. See [System Persona](docs/16_SYSTEM_PERSONA.md).

## Live AI stack

- **GPT-5.6** (OpenAI Agents SDK, TypeScript): the live Investigator uses five read-only evidence tools and a Zod-validated structured result. Its strict live path passed the full insurance run; deterministic TimeShift and postmortem stages remain on the shared event contract.
- **Codex** (`@openai/codex-sdk`, sandboxed `workspace-write`): the implemented ProofPatch adapter repairs a fresh fixture Git workspace with networking disabled and a one-file allowlist. Atlas independently checks the failing test before and passing test after. Codex is also being used to build the app-see the [build log](docs/10_BUILD_LOG.md) and add the primary `/feedback` session ID before submission.
- **Deterministic scenario engine**: virtual clock + seeded metrics + a real git fixture repo. In live/hybrid mode the Investigator/Codex path is live; in default replay mode the agent-facing artifacts are deterministic while the red-to-green test execution remains real. Synthetic telemetry is always labeled.

## Verifying before you record or submit

```bash
npm run check                              # lint · unit tests · build · typecheck
npm start                                  # then, in another terminal:
npm run test:e2e -- http://127.0.0.1:3000  # full HTTP/SSE journey, 12 assertions
npm run test:supabase-schema               # after applying all migrations
npm run test:supabase-auth                 # two-account provisioning + RLS isolation
npm run test:supabase-persistence -- http://127.0.0.1:3000
```

`npm run check` is the gate. `test:e2e` drives deploy → incident → investigation →
ProofPatch → red-to-green proof → approval-gated recovery → postmortem and exits
non-zero if any invariant breaks.

When `ATLAS_STORAGE=supabase` and the server-only service-role key are configured,
Atlas asynchronously persists the complete incident record and can recall a matching
root-cause memory in a later run. The persistence verifier drives two complete runs,
asserts durable red-to-green artifacts plus later-run recall, and removes its synthetic rows.

## Getting started

**No API key required.** The full loop runs on seeded fixtures.

```bash
npm install
npm run dev
```

Open **http://localhost:3000** and create an account at **/signup**. The account intentionally starts empty; attach an authorized GitHub repository and Atlas creates its repository workspace automatically. Selecting several repositories creates one workspace per repository, switchable from the sidebar. `/app` and `/app/control-room` always require a validated account session. `/demo` remains the separate no-login evaluation sandbox.

### Professional account setup

The account product uses Supabase Auth with server-validated, cookie-backed sessions. Rotate any key or password that has ever been pasted into chat before connecting the project.

1. Set the browser-safe project URL and **publishable key** in `.env.local` before building:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_ROTATED_PUBLISHABLE_KEY
```

2. Apply the SQL migrations in filename order from `supabase/migrations/`.
3. In Supabase Auth URL Configuration, set the Site URL to this app's origin and allow `<origin>/auth/callback` for local and hosted environments.
4. Start Atlas, create an account at `/signup`, confirm the email if enabled, then authorize at least one repository from the onboarding screen. Atlas creates the protected repository workspace only after GitHub verifies access.

The service-role key is not required for browser authentication and must never be exposed through `NEXT_PUBLIC_*`. Detailed setup, route behavior, production SMTP guidance, and acceptance checks are in [docs/20_PROFESSIONAL_MVP_AND_AUTH.md](docs/20_PROFESSIONAL_MVP_AND_AUTH.md).

### Running the demo

1. **Deploy release** - v2.8.0 ships a cache migration and enables `cache_v2`.
2. Metrics degrade; Atlas opens an incident (deterministic threshold code, not AI).
3. **Investigate incident** - streamed investigation steps, then the causal timeline.
4. **Ask TimeShift** - the counterfactual branch: what if the flag had stayed off?
5. **Generate ProofPatch** - the regression test runs for real in a temporary sandbox:
   it **fails** on the unpatched fixture, then **passes** on the patched one.
6. **Approve patched redeploy** - recovery, then the postmortem.
7. **Reset demo** (top right) - returns to a clean, reproducible starting state.

`npm run build && npm start` for a production build.

The long-running public container profile passes browser-safe Supabase values at
**build time** (required by Next.js), preserves local account data, and exposes a
health check:

```bash
docker compose --env-file .env.local up --build
```

For safety, this judge-facing profile receives no Docker socket and displays the
authenticated real-repository runner as unavailable. `/demo` still includes the
complete controlled red → green proof. Run authenticated repository ProofPatch
directly on a trusted development host with Docker until the runner is deployed
as a separately authenticated worker or micro-VM service.

To verify the real-repository execution boundary locally, start Docker and run:

```bash
npm run test:proofpatch-security
```

### Runtime modes

```env
# Always works with no credentials
ATLAS_MODE=replay

# Use GPT/Codex; show a real failure if either is unavailable
ATLAS_MODE=live

# Use GPT/Codex, then visibly fall back to verified replay on failure
ATLAS_MODE=hybrid
```

For `live` or `hybrid`, set `OPENAI_API_KEY`. A hosted Codex run can use the same key or a server-only `CODEX_API_KEY`; a developer machine may use its existing Codex login. Optionally set `GEMINI_API_KEY` with `GEMINI_MODEL=gemini-3.1-pro-preview`: Atlas uses it only as an explicitly labelled provider fallback for reasoning, semantic retrieval, environment planning, and verified source repair. Gemini does not masquerade as Codex, and every fallback repair must pass the same independent red-to-green gate. Never put keys in `NEXT_PUBLIC_*` variables.

### What is real vs. seeded

| Real | Seeded |
|---|---|
| The git fixture repo (`fixtures/checkout-service`) | Metrics, logs, deploy events |
| The regression test, executed in a temp sandbox | Anomaly onset and detection |
| The red→green gate and server-side recovery lock | Investigation + patch only in replay mode |
| GPT evidence tools and Codex sandbox in live/hybrid mode | The controlled checkout-service world |
| Authenticated connected-repository path when a GitHub App and trusted Docker-capable runner are configured | This runner is deliberately disabled in the public container profile |

Synthetic telemetry is labelled as such in the interface. Live GPT-5.6 and Codex use the same validated event contract as replay and have passed a strict credentialed insurance run. A static design prototype of the original concept is in [`prototype/`](prototype/).

## Demo

📺 YouTube demo: *(link lands Jul 21)* · Demo scenario: deploy `checkout-service v2.8.0` (cache migration + `cache_v2` flag) → latency spike → investigation → counterfactual → verified patch → recovery.

## Honesty & attribution

Synthetic telemetry is labeled synthetic. Codex is a build collaborator, not a substitute for product judgment - decisions are logged in [docs/DECISION-LOG.md](docs/DECISION-LOG.md) and the [build log](docs/10_BUILD_LOG.md). No secrets in the repo; `.env.local` is gitignored.

## License

MIT - see [LICENSE](LICENSE).
