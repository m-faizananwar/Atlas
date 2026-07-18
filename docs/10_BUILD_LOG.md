# Atlas — Build Log

*Updated daily. This document is submission-critical: it becomes the README's "How Codex was used / How GPT-5.6 was used" sections and the Devpost description. Log honestly — judges review the `/feedback` Codex session against claims.*

Format per day: **Built** (what shipped) · **Codex** (what Codex generated/refactored/tested) · **GPT-5.6** (what the model designed/reasoned in-product) · **Human decisions** (architecture, prompts, product calls).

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

**MVP continuity update**
- Removed infrastructure-warning copy from the account experience.
- Made Sign in/Create account a prominent segmented choice and exposed the dashboard directly from the account pages.
- Added a short-lived local MVP identity cookie so signup/sign-in can enter the seeded dashboard before Supabase is connected. No password is stored and the cookie is not an authorization boundary.
- Made `/app` and `/app/control-room` functional without Supabase while retaining the durable Supabase path for later activation.

## Day 2 — Mon Jul 20 (investigation core)

- _(fill in — record first insurance run tonight)_

## Day 3 — Tue Jul 21 AM (patch loop + polish)

- _(fill in)_

## Submission day — Tue Jul 21 PT

- `/feedback` session ID: _(paste here AND in Devpost form)_
- Video URL: _(paste)_
- Final commit: _(sha)_
