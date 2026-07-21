# Atlas — Build Log

*Updated daily. This document is submission-critical: it becomes the README's "How Codex was used / How GPT-5.6 was used" sections and the Devpost description. Log honestly — judges review the `/feedback` Codex session against claims.*

Format per day: **Built** (what shipped) · **Codex** (what Codex generated/refactored/tested) · **GPT-5.6** (what the model designed/reasoned in-product) · **Human decisions** (architecture, prompts, product calls).

## Submission-readiness hardening — Jul 19

**Built**
- Added committed timed JSONL replay artifacts, clickable causal evidence inspection, a working Markdown postmortem copy action, route-level phase guards, duplicate-recovery rejection, and SSE heartbeats.
- Upgraded Next.js to 15.5.20 and added ESLint, unit/contract tests, TypeScript validation, and production build verification under `npm run check`.

**Verification**
- `npm run check` passes and `npm audit` reports zero vulnerabilities.
- Ten consecutive no-key HTTP/SSE replay runs passed end to end with an evidence-linked timeline, real red-to-green fixture proof, approval-gated recovery, and postmortem.

**Honesty boundary**
- Live GPT-5.6 and Codex adapters remain compiled but uncredentialed because no project API key is installed. Do not describe them as live-verified until the operator completes and records the insurance run.

---

## Day 0 — Sat Jul 18 (setup & strategy)

**Built**
- Repository structure, full documentation suite (`docs/00–14`), static UI prototype (`/prototype`).
- Competitive research across 22 products (AI SRE startups, observability incumbents, incident platforms, delivery platforms, hyperscaler agents) → [COMPETITIVE-LANDSCAPE.md](COMPETITIVE-LANDSCAPE.md).
- Architecture research: OpenAI Agents SDK (TS) + `@openai/codex-sdk` + Next.js SSE design → [04_TECHNICAL_DESIGN.md](04_TECHNICAL_DESIGN.md).

**Codex**
- _(pending — primary Codex session starts Day 1; record session start time here)_

**GPT-5.6**
- _(pending — first in-product calls Day 2)_

**Human decisions**
- Track: Developer Tools. Product: the closed loop (deploy → risk → investigate → verified fix → recover → postmortem) with TimeShift counterfactual as signature feature.
- Honesty split: real AI reasoning over deterministic fixture world; synthetic telemetry labeled.
- Stack at kickoff: single Next.js 15 process, TypeScript, Agents SDK, Codex SDK, SSE, shadcn/ui, in-memory event log + JSON/Markdown artifacts. This was later extended with Supabase Auth/workspace metadata while preserving the database-independent judge path.
- Record/replay is a day-1 feature, not an afterthought.

---

## Day 1 — Sun Jul 19 (foundation)

**Built**
- Replaced the static prototype-only repository with a runnable Next.js 15 App Router control room.
- Implemented one typed in-process event log and SSE stream (`/api/stream`); deploy, investigation, counterfactual, patch, recovery, and reset endpoints all project through it.
- Shipped a credential-free replay scenario: deployment → synthetic SEV-1 checkout incident → causal investigation → TimeShift → ProofPatch → red-to-green proof gate → human approval → recovery → postmortem.
- Added `fixtures/checkout-service`, a small seeded checkout bug, and a native Node test runner. ProofPatch now copies the fixture into a temporary sandbox, confirms the regression test fails, applies the replay candidate, and confirms it passes before enabling recovery.
- Added committed synthetic incident and postmortem artifacts plus a judge-friendly `.env.local.example`.
- Ran `npm run build` successfully and completed a browser smoke test of the full replay path.

**Codex**
- Generated the initial executable Next.js application structure, typed event contracts, SSE transport, replay scenario, and responsive control-room UI from the approved specifications.
- Reconciled implementation wording with the replay state so the README does not claim live GPT/Codex runs that are not yet wired.

**GPT-5.6**
- Not yet invoked inside Atlas. Current agent content is deterministic replay data and is explicitly represented as such.

**Human decisions**
- Preserve the event log as the single source of truth; all future live Agents SDK/Codex runs must emit the same event union.
- Keep replay as the default judge path until a successful recorded live run exists.
- Isolate every browser with an opaque run ID and a bounded `Map<runId, RunState>` so concurrent judges cannot leak events or resets into one another's demo.
- Treat Atlas's persona as a projection of evidence and system state: body/senses/voice/immune-response metaphors improve comprehension, but never authorize unsupported claims or autonomous production changes.
- Added the final hosted topology and acceptance matrix: Atlas supervises a controlled checkout-service receiving measured synthetic traffic, with local replay as the mandatory fallback.
- Added an optional Supabase Engineering Memory schema with RLS enabled and no anonymous policies. No remote connection was attempted because credentials shared in chat must be rotated before use.
- Added a comprehensive project status report that separates implemented, scaffolded, and planned capabilities, plus a final setup/deployment/testing/submission plan with explicit stop/go gates.
- Added `docs/README.md` as the canonical documentation index so teammates and judges can navigate the product, engineering, hosted, and submission materials.
- Installed the official TypeScript Agents SDK and Codex SDK, upgrading Zod to v4 to satisfy the SDK contract.
- Implemented the live Production Investigator with five read-only fixture-evidence tools and a Zod-validated investigation result.
- Implemented live Codex ProofPatch in a temporary Git workspace with networking disabled, approval policy `never`, and a strict `src/cache.js` file allowlist.
- Moved `patch.ready` behind the independent red/green proof and added a server-side recovery guard. Calling recovery before proof now returns HTTP 409.
- Added runtime visibility: the UI distinguishes live GPT/Codex, deterministic replay, and visible hybrid fallback without exposing credentials or private reasoning.
- Production build passed. HTTP/SSE smoke testing produced 36 ordered events from deploy to postmortem; recovery returned 409 before proof and 200 after proof. In-app browser QA completed the full operator journey.

**Live verification note:** no OpenAI key was available in this build environment, so the new live adapters are compiled but not yet credential-tested. Replay remains the truthful default until an insurance run is recorded.

### Professional MVP account layer

**Built**
- Added Supabase SSR clients, cookie refresh middleware, and fresh server-side user validation for protected product routes.
- Added polished sign-up, sign-in, password recovery, password update, callback, and sign-out flows with accessible validation and intentional unconfigured states.
- Added protected `/app` and `/app/control-room` surfaces while preserving `/demo` as the no-login judge path.
- Added profiles, workspaces, memberships, projects, RLS policies, and automatic starter-workspace provisioning in a second migration.
- Updated landing navigation, environment contract, README, setup plan, status report, and a dedicated professional-MVP runbook.
- Production build and local browser checks passed for auth UI, unconfigured failure handling, protected redirects, and guest-demo access.

**Codex**
- Designed and implemented the server/client auth boundary, the workspace onboarding surface, RLS migration, security hardening, documentation, and verification passes.

**Human decisions**
- Keep both entrances: zero-friction `/demo` for judges and authenticated `/app` for a credible professional product.
- Treat every credential previously shared outside a secret manager as compromised; block remote migration and credentialed testing until rotation.
- Keep operational event delivery in memory even after adding Supabase so database availability cannot break the demo.

**Verification note:** remote signup, confirmation, recovery, and cross-user RLS remain unverified until rotated Supabase credentials are installed and both migrations are applied.

**Access-boundary correction**
- Kept Sign in/Create account as a prominent segmented choice and removed duplicated account navigation.
- Replaced the temporary preview path with persistent SQLite identity for zero-setup local evaluation: scrypt-hashed passwords, token-hashed sessions, HttpOnly cookies, and durable workspace provisioning.
- Made middleware, `/app`, and `/app/control-room` independently fail closed whenever a validated provider session is absent.
- Kept `/demo` as the single explicitly public evaluation path and labelled it as such on the account surface.

### Complete authenticated workspace

**Built**
- Added protected Overview, Deployments, Incidents, Repositories, Engineering Memory, Settings, and control-room routes inside one responsive workspace shell.
- Added persistent local operational records and central workspace loading across SQLite and Supabase provider modes.
- Initially wired repository references and workspace identity forms to server actions; this was then corrected so a URL is never represented as GitHub authorization.
- Added release supervision, evidence-linked incident detail, proof policy, confidence-labelled Engineering Memory, storage/provider status, and account security state.

**Codex**
- Implemented the shared data contracts, persistence tables, route surfaces, active navigation, server actions, and browser verification pass.
- Exercised all six workspace routes, persisted a workspace identity update, followed the incident handoff into the control room, and reran the production build.

**Human decisions**
- Keep the workspace useful without making the judge demo depend on Supabase availability.
- Treat local identity as a real development provider, not an authentication bypass; preserve Supabase as the hosted production provider.
- Require every prominent visible dashboard action to resolve to a working route or persistent mutation.

### GitHub App authorization boundary

**Built**
- Replaced manual URL registration with an OAuth-first GitHub App flow using random state and PKCE.
- Added a short-lived encrypted HttpOnly flow token, GitHub user verification, official App installation, and a setup callback that proves the user can access the returned installation before workspace association.
- Added SQLite and Supabase installation/repository schemas without persisting OAuth or installation tokens.
- Added raw-body HMAC-SHA256 webhook validation, constant-time signature comparison, delivery idempotency, repository add/remove synchronization, suspension handling, and uninstall unsync while preserving historical incidents.
- Rebuilt the repository UI around authorized installations and clearly separated the synthetic checkout fixture.

**Verification**
- Production build passes with all four GitHub routes.
- GitHub's published webhook signature test vector passes; a tampered payload is rejected.
- Remote installation remains pending the manual GitHub App registration and credential configuration in `docs/21_GITHUB_APP_SETUP.md`.

## Day 2 — Mon Jul 20 (investigation core)

**Built**
- Added real-repository ProofPatch behind authenticated GitHub App ownership: clone an authorized repository, reproduce its actual failing test, let Codex repair source, independently rerun the identical command, and optionally open a branch and pull request.
- Replaced host-process test execution with disposable Node 22 Docker runners. Dependency installation disables lifecycle scripts; proof containers receive no Atlas secrets, have no outbound network, drop Linux capabilities, and enforce CPU, memory, process, timeout, and temporary-filesystem limits.
- Added per-repository concurrency locking, same-origin POST protection, installation-token revocation, test-file rejection, file/diff size limits, and support for newly created source files in commits.
- Narrowed the honest supported contract to Node.js repositories and added `npm run test:proofpatch-security`.

**Verification**
- Latest production build includes `/api/repo/proofpatch` and passes type validation.
- Unauthenticated ProofPatch returns 401; a cross-origin request returns 403.
- Container smoke test proves a parent-process secret canary is absent, outbound test networking is blocked, the fixture fails before repair, and the identical test passes after repair.

**Human decisions**
- Prefer one ecosystem with a demonstrable isolation boundary over unsupported multi-language claims.
- Keep `/demo` deterministic and public; permit real repository execution only for authenticated, explicitly installed repositories.

### Production boundary and judge-path verification

**Built with Codex**
- Centralized browser same-origin enforcement across deploy, investigation, TimeShift, patch, recovery, reset, and authenticated repository ProofPatch routes.
- Added regression tests for same-origin, cross-origin, `Sec-Fetch-Site`, and non-browser request behavior.
- Added `/api/health` and a Docker health check for long-running container deployment.
- Added a Render Blueprint and public-container capability switch; the hosted web process receives no Docker socket and shows repository ProofPatch as intentionally unavailable.
- Reconciled vision and hackathon scope documents with the implemented protected account/GitHub MVP shell.
- Removed the implicit shared `local-default` incident run. Stream and action routes now reject missing or unsafe run IDs with HTTP 400.

**Verified**
- `npm run check` passed with zero dependency audit findings.
- Ten unit/security/contract tests passed after the run-ID boundary was hardened.
- Production route checks proved `/demo` public, `/app/*` login-protected, unauthenticated repository ProofPatch `401`, and cross-site workflow mutations `403`.
- Full production HTTP/SSE journey passed: 40 events in 70.2 seconds, evidence-linked investigation, red-to-green ProofPatch, approval-gated recovery, and generated postmortem.
- A disposable local-provider production test created an account and workspace, loaded Overview plus all six protected product routes, signed out, and proved `/app` immediately returned to `/login?next=%2Fapp`.
- The exact public Docker image built and reported healthy; its filesystem contained none of the configured server-only credentials. Replay/memory/repository-runner-disabled capabilities were enforced, and the container passed all 12 HTTP/SSE assertions in 7.7 seconds.
- A strict no-fallback live insurance run passed: 39 events in 65.3 seconds, evidence-linked GPT investigation, Codex patch source, real red-to-green proof, approval-gated recovery, and postmortem.

**Human decisions**
- Keep `/demo` as the only no-login product experience.
- Keep Supabase and GitHub persistence outside the replay critical path.
- Use a controlled Atlas-owned target or fixture; never ask judges to connect an enterprise production environment.

### Credential-safe repository transport and Engineering Memory

**Built with Codex**
- Replaced credentialed Git clone/push URLs with a temporary mode-0700 askpass helper and minimal Git environment; added URL/credential contract tests.
- Added the server-only `AtlasStore` interface and ordered Supabase projection for runs, events, incidents, evidence, patches, verification, recovery, postmortems, and root-cause memories.
- Added deterministic fingerprint retrieval, a visible `memory.recalled` event for later matching runs, and an end-to-end Supabase persistence verifier that cleans up its synthetic records.

**Verified**
- Fourteen unit/security/projection tests, production build, and TypeScript validation pass.
- The no-database replay journey still passes all 12 assertions in 7.6 seconds.
- With `ATLAS_STORAGE=supabase` enabled against the configured but unmigrated project, all remote writes failed closed while the full 12-assertion journey still passed in 7.6 seconds; persistence is not on the SSE/proof critical path.
- Remote Supabase persistence remains intentionally unclaimed until all migrations are applied and `test:supabase-persistence` passes.

**Security review follow-up**
- Added an idempotent upgrade migration so already-initialized databases receive every uniqueness guarantee required by persistence upserts.
- Scoped Engineering Memory retrieval explicitly to `demo:synthetic:v1`; future private workspaces require their own scope and cannot leak memories through fingerprint-only lookup.
- Release completed persistence queues, errors, and per-run projection contexts after the postmortem flush so the long-running process remains bounded.
- Re-ran fourteen tests, lint, production build, and TypeScript validation successfully after the hardening changes.

## Day 3 — Tue Jul 21 AM (patch loop + polish)

### Repository-first workspace lifecycle

**Built with Codex**
- Removed account-time workspace and starter-project provisioning from both SQLite and Supabase signup paths.
- Added a dedicated zero-workspace onboarding screen; no private dashboard renders until a repository has been authorized.
- Provisioned one stable workspace and non-synthetic project per verified GitHub repository, including repositories later added through signed webhooks.
- Added a responsive repository-workspace dropdown backed by a same-origin endpoint, membership validation, and an HttpOnly active-workspace cookie.
- Added an exact-match migration that removes only untouched legacy starter workspaces while preserving real repositories and historical workspaces.
- Updated the two-account Supabase verifier to assert zero workspaces at signup, repository-time provisioning, owner access, and cross-workspace RLS isolation.

**Verified**
- Repository naming and stable-slug unit tests pass.
- ESLint and source-only TypeScript validation pass after the concurrent UI reconciliation.
- Remote acceptance remains pending application of migration `202607200006_repository_first_workspaces.sql` and the updated Supabase schema/auth verifiers.

### Flagship liquid-glass landing page

**Built with Codex**
- Reframed the public landing page around the proof-first promise and the no-login judge demo rather than the authenticated workspace funnel.
- Added a responsive, keyboard-accessible product showcase for Investigation, TimeShift, ProofPatch, and Recovery using the seeded checkout incident; no marketing screenshot or third-party asset is required.
- Added a dark-aurora liquid-glass system with progressive backdrop-filter, coarse-pointer, no-JavaScript, and reduced-motion fallbacks.
- Added landing-route and CTA assertions to the existing end-to-end smoke runner.

**Human decisions**
- Keep “Run the demo” as the dominant conversion and workspace signup as the secondary action.
- Use truthful code-rendered seeded scenario content and label it as a preview instead of presenting it as live telemetry.
- Keep the visual treatment dark, restrained, and control-room credible rather than expanding into unrelated product features.

### Product-wide visual reconciliation

**Built with Codex**
- Extended the landing page's dark-aurora liquid-glass system into the public control room, authentication and password flows, repository onboarding, workspace navigation, loading skeletons, and every authenticated tool page.
- Reworked shared cards, buttons, status surfaces, sidebars, headers, workspace switcher, and empty states so dense operational pages retain hierarchy without becoming decorative marketing screens.
- Preserved route behavior, evidence semantics, replay honesty labels, approval gates, and the `/demo` versus `/app/*` access boundary.

**Verified**
- Full 36-event replay journey passes from landing through postmortem.
- All 33 unit and security tests, TypeScript validation, and the production Next.js build pass.

## Submission day — Tue Jul 21 PT

- `/feedback` session ID: _(paste here AND in Devpost form)_
- Video URL: _(paste)_
- Final commit: _(sha)_
