# Decision log

## 2026-07-19 - Submission scope reset and verified replay artifacts

**Decision:** Document 13 remains the hackathon scope authority. The no-key replay, evidence inspection, proof gate, and submission assets outrank further Supabase, GitHub App, or hosted-target work. Optional professional features already implemented may remain, but cannot become dependencies of `/demo`.

**Reason:** Ten consecutive HTTP/SSE replay journeys pass with validated evidence and real red-to-green verification. The remaining disqualification risks are unverified live-model claims and incomplete submission media, not missing account or integration features.

## 2026-07-18 - Product direction: Atlas closed loop, TimeShift as a feature

**Decision:** Build **Atlas** - the AI Operating System for Software Delivery - as the closed loop: deploy → risk prediction → anomaly → evidence-linked investigation → counterfactual (TimeShift) → verified fix (ProofPatch) → recovery → postmortem. TimeShift (the earlier working direction as a standalone product) becomes Atlas's signature counterfactual feature rather than the whole product.

**Reason:** Competitive research across 22 products (see [COMPETITIVE-LANDSCAPE.md](COMPETITIVE-LANDSCAPE.md)) shows root-cause investigation alone is saturated (Resolve.ai, Datadog Bits, Traversal, etc.). The defensible positions are narrower: counterfactual incident replay (no commercial equivalent), an incident-derived regression test as the fix gate, and the loop connecting pre-deploy risk to post-incident remediation - which the market splits cleanly in two and nobody spans.

**Revised 2026-07-19:** second research pass (see §F) found GitHub Agentic Autofix shipped 2026-07-10 with a real verification loop, and Metoro Guardian covers four stages. Claim wording tightened across docs; "nobody verifies fixes" is false and must never be said.

**Status:** Active.

## 2026-07-18 - Track: Developer Tools

**Decision:** Submit under Developer Tools (not Work & Productivity).

**Reason:** DevOps/CI-CD/incident-response tooling is the track's explicit description; judging expectations for dev tools (testable by judges, installation instructions) match our replay-mode design.

## 2026-07-18 - Stack

**Decision:** Single Next.js 15 App Router app, TypeScript, OpenAI Agents SDK (TS) for orchestration, `@openai/codex-sdk` for in-product patch generation, SSE transport, shadcn/ui, no database (in-memory event log + JSON/Markdown artifacts), run locally via `next start`. Record/replay middleware from day 1 (`ATLAS_MODE=live|replay|hybrid`).

**Reason:** One process = fewest demo-day failure modes; Codex SDK requires a local long-lived Node process anyway; Agents SDK stream events map 1:1 to the investigation-feed UI; replay mode satisfies the "judges test without rebuilding" requirement with zero API key. Full rationale in [04_TECHNICAL_DESIGN.md](04_TECHNICAL_DESIGN.md).

**Revised 2026-07-19:** Supabase Auth and workspace/project metadata were added for the professional `/app` entrance. The original reliability boundary remains: `/demo`, the run-scoped event stream, replay, and proof gate do not require the database.

## 2026-07-18 - Repo restructure

**Decision:** Consolidated the earlier `upstream/` workspace: its doc stubs were superseded by the full `docs/00–14` suite; its static UI mock kept as `/prototype` (design reference for the control-room aesthetic). Root docs renumbered into one suite.

## 2026-07-18 - Honesty split

**Decision:** In live/hybrid mode, GPT-5.6 investigation and Codex repair are real model/agent output over deterministic fixtures. The public replay path re-emits validated recordings; seeded risk, TimeShift, recovery, and postmortem remain deterministic. No fabricated "production" claims.

**Reason:** Judges (esp. technical staff) punish fakery; determinism guarantees the demo; the split is itself a defensible engineering story.

## 2026-07-18 - Upstream repository attached

**Decision:** `https://github.com/m-faizananwar/Atlas.git` is `origin`; the GitHub repo is empty, so this workspace's history becomes the initial push (branch `main`).

## 2026-07-19 - Replay-first executable slice

**Decision:** Ship the first runnable slice as a deterministic event-stream implementation before attaching live OpenAI runners.

**Reason:** It makes the complete demo path available to a judge with no API key, validates the event-log architecture, and prevents the README/demo from overstating prototype behavior. Live Agents SDK and Codex SDK adapters must preserve the same validated event contracts and be recorded before they are described as live in the product.

## 2026-07-19 - Recovery path: verified patched redeploy only

**Decision:** Atlas exposes no rollback action in the hackathon product. Recovery requires a red-to-green verification result and an explicit human approval before a patched redeploy.

**Reason:** One forward-recovery path is clearer in the three-minute story, makes ProofPatch the actual gate rather than an optional decoration, and avoids unsafe or misleading automatic operational behavior. Competitor research may still discuss rollback products as prior art; Atlas itself does not execute rollback.

## 2026-07-19 - Concurrent judge isolation without accounts

**Decision:** Each browser creates an opaque run ID. The server stores a separate event emitter, sequence, and event log in a TTL- and size-bounded `Map<runId, RunState>`.

**Reason:** Judges running their own clone are naturally isolated, while judges sharing a hosted demo must not receive or reset another person's events. Accounts and a database are unnecessary for this boundary and would add friction to the judge path.

## 2026-07-19 - Atlas has an evidence-grounded system persona

**Decision:** Present Atlas as the software system's observable body and voice: senses, nervous system, brain, memory, immune response, and approval-locked hands. Voice messages are generated only from typed events and evidence.

**Reason:** This makes autonomy legible and emotionally memorable while preserving technical trust. The persona may describe measured pain and request permission; it may not fabricate emotions, claim unsupported causality, or bypass human approval.

## 2026-07-19 - Hosted controlled target and optional Supabase memory

**Decision:** The final hosted judge path supervises an Atlas-owned `checkout-service` receiving bounded synthetic traffic. Supabase persists Engineering Memory through an optional server-side `AtlasStore`; bounded memory remains the zero-credential default and SSE critical path.

**Reason:** A measured failure in a real hosted target is stronger than a browser-only animation, while using an enterprise's production environment would be unsafe and non-reproducible. Persistent memory supports the living-system thesis only when the demo retrieves a relevant prior incident. Database availability must never determine whether a judge can complete the workflow.

**Revised 2026-07-20:** the separate measured target and Supabase Engineering Memory adapter are not implemented. The verified deployable judge path is the Atlas replay container with real fixture red-to-green execution. Submission materials must describe the measured target as future topology unless it ships.

## 2026-07-20 - Same-origin mutation boundary and health contract

**Decision:** Every browser-triggered workflow mutation rejects a mismatched `Origin` or `Sec-Fetch-Site: cross-site`; signed GitHub webhooks remain exempt because signature verification is their trust boundary. Atlas exposes a no-secret `/api/health` endpoint and the container checks it directly.

**Reason:** Public replay actions can still consume AI and compute resources. A public judge path is not permission for unrelated sites to start Atlas workflows in a judge's browser. The health contract gives a long-running container host a deterministic readiness/restart signal.

## 2026-07-20 - Public web service and repository runner are separate trust zones

**Decision:** The Render judge service runs deterministic `/demo`, Supabase-backed accounts, and the protected workspace without a Docker socket. `ATLAS_REPO_PROOFPATCH_ENABLED=false` removes the non-working action from that host. Real-repository ProofPatch remains enabled only on a trusted direct host until it moves behind an authenticated worker or micro-VM service.

**Reason:** A Docker-socket mount grants the web process host-equivalent control. It is not a professional multi-tenant isolation boundary. The controlled fixture's real red-to-green proof remains fully available to judges, while the verified real-repository wedge is demonstrated from a trusted environment.

## 2026-07-19 - Live runtime preserves the replay contract

**Decision:** The GPT-5.6 Investigator and Codex ProofPatch emit the same run-scoped event types as deterministic replay. `replay` never calls external AI, `live` fails visibly rather than substituting seeded output, and `hybrid` may visibly fall back to replay.

**Reason:** Judges must be able to distinguish real model execution from deterministic insurance behavior. One event contract keeps the UI and approval policy consistent across modes.

## 2026-07-19 - Patch readiness is a server-enforced proof state

**Decision:** Atlas emits `patch.candidate` before/while presenting verification and emits `patch.ready` only after failure-before/pass-after proof. The recovery route independently checks the run log for a passing proof and returns HTTP 409 otherwise.

**Reason:** Hiding a button is not a safety boundary. The product's central trust claim must remain true for direct API callers as well as UI users.

## 2026-07-19 - Professional accounts coexist with the judge sandbox

**Decision:** Add Supabase email/password authentication, RLS-protected workspace/project metadata, and protected `/app` routes while keeping `/demo` complete and available without login.

**Reason:** A professional MVP needs durable user and workspace identity, but forcing judges through email confirmation before seeing Atlas creates avoidable evaluation risk. The authenticated product and frictionless sandbox serve different audiences and share the same operational control room. Supabase is not placed in the run-event critical path.

**Security gate:** Credentials previously shared outside a secret manager must be rotated before remote migration or testing. Only the browser-safe publishable key may use a `NEXT_PUBLIC_*` variable; service-role credentials remain server-only.

**Revised 2026-07-19:** A temporary local-session approach was evaluated and removed. Every `/app` route now fails closed without a server-validated Supabase user. `/demo` is the sole public operational experience; public pages must never offer direct workspace access, preview cookies, or bypass flags.

## 2026-07-20 - Real-repository ProofPatch is Node-only and container-isolated

**Decision:** Support a deliberately narrow real-repository wedge: authenticated GitHub App repositories with Node.js tests. Dependency installation and both proof executions run in disposable Docker containers; test networking is disabled and no Atlas environment variables enter the container. Codex receives a minimal environment, no network, and a run-scoped workspace. Arbitrary install commands and non-Node ecosystems are rejected.

**Reason:** A fixed shell-command allowlist does not make repository package scripts trustworthy. Running them in the Next.js process would expose Atlas secrets and the host filesystem. A narrow, tested Node contract is more professional than advertising broad language support without equivalent isolation. The public synthetic demo remains independent of Docker and real repository access.

**Proof policy:** The original test must fail; the same command must pass afterward; test-file edits, patches over 24 files, and diffs over 256 KiB are refused. Containers, dependency volumes, temporary directories, and installation tokens are cleaned up on every exit path. See [22_PROOFPATCH_SECURITY.md](22_PROOFPATCH_SECURITY.md).

## 2026-07-20 - Missing run IDs fail closed

**Decision:** every incident stream and action route requires a validated opaque run ID. Missing or unsafe values return HTTP 400; there is no shared fallback run.

**Reason:** the browser already creates one ID per tab. A shared server fallback was unnecessary and could let raw clients observe or reset the same incident state.

**Consequence:** the public UI and smoke runner are unchanged, while direct API clients must supply `?run=<safe-id>` or `x-atlas-run-id`.

## 2026-07-20 - Engineering Memory is explicitly scoped

**Decision:** Every persisted memory carries a mandatory scope key, and retrieval requires the same scope. The public synthetic journey uses `demo:synthetic:v1`; future workspace incidents must use a workspace-specific scope and may never fall back to the demo scope.

**Reason:** Fingerprint similarity is not an authorization boundary. Explicit scoping prevents a matching root-cause pattern from revealing one workspace's memory to another run while preserving safe cross-run learning inside the synthetic judge experience.

**Operational consequence:** Persistence queues and per-run projection contexts are released after the postmortem flush. A follow-up migration upgrades databases that applied the initial schema before scoped memory and required upsert indexes were introduced.

## 2026-07-20 - Workspaces represent verified repositories, not accounts

**Decision:** Account creation provisions identity and profile only. Atlas creates one stable workspace and one non-synthetic project for each repository only after the GitHub App flow verifies installation access. The sidebar switches among memberships through a server-validated HttpOnly active-workspace cookie.

**Reason:** An empty account must not look as though it owns a checkout service, incident, latency metric, or learned memory. Repository-scoped workspaces make isolation and provenance understandable: every operational claim belongs to a system the user explicitly authorized.

**Lifecycle:** Repository removal or App uninstall marks synchronization inactive but preserves historical evidence. An exact-match migration deletes untouched legacy starter workspaces only; any workspace with a real repository or non-starter project is preserved.

## 2026-07-22 - Gemini is an explicit availability fallback, never a disguised Codex run

**Decision:** Keep GPT-5.6 and Codex as the primary Build Week implementation. When OpenAI fails because of quota, billing, authentication, timeout, or provider networking, retry reasoning, semantic retrieval, environment planning, and source repair with `gemini-3.1-pro-preview`. Provider labels and patch metadata must report Gemini when it ran.

**Safety:** Gemini repair can edit only existing tracked source files in the disposable clone. It cannot alter tests, manifests, lockfiles, workflows, or dependencies. The existing environment freeze, changed-file limits, test-file rejection, identical-command red-to-green proof, and human approval gate remain authoritative. A Gemini-generated patch that does not pass the proof is rejected.

**Reason:** Provider failure should not stop a legitimate operator workflow, but availability must not weaken provenance or let the product claim Codex work that another model performed. Replay remains the zero-key judge fallback.
