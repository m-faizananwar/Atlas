# Atlas — Final Setup, Deployment, Testing, and Submission Plan

This is the operational checklist from the current repository to the final judge experience. It distinguishes mandatory work from optional work and defines the exact acceptance gate for every phase.

## 0. Security gate before infrastructure work

- [ ] Rotate the Supabase database password shared outside a secret manager.
- [ ] Rotate the exposed service-role/server key; rotate dependent public keys if the Supabase project requires it.
- [ ] Store replacements directly in local/hosting environment variables—never chat, Git, screenshots, or logs.
- [ ] Keep `.env.local` untracked.
- [ ] Run a repository and Git-history secret scan before making the repository public.

**Stop gate:** do not connect Atlas, run remote migrations, or seed the database until exposed credentials are rotated.

## 1. Developer workstation setup

### Prerequisites

- Node.js 22 or newer (required by the installed Agents SDK).
- npm.
- Git.
- Docker only when beginning the hosted-target phase.
- Supabase CLI or SQL Editor only when applying the optional hosted schema.
- OpenAI API access and Codex authentication for live/record mode.

### Fresh clone path

```bash
git clone https://github.com/m-faizananwar/Atlas.git
cd Atlas
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000` and select the demo, or navigate to `/demo` directly.

### Zero-credential environment

```env
ATLAS_MODE=replay
ATLAS_STORAGE=memory
```

**Acceptance:** a clean clone reaches the control room and completes the replay without OpenAI, Supabase, GitHub, or hosting credentials.

## 2. Live OpenAI agent setup

### Implemented connection

- [x] Add the OpenAI Agents SDK dependency approved in the technical design.
- [x] Implement read-only tools over fixture commits, deploy events, metrics, logs, and flag history.
- [x] Implement the structured Production Investigator.
- [ ] Implement live Release Commander, TimeShift, and Postmortem agents only after the core insurance run is stable.
- Reference model IDs only through environment variables.
- Validate every final result with Zod before emitting UI events.
- Map agent stream events into the existing run-scoped `AtlasEvent` contract.

### Credentialed insurance run

1. Put `OPENAI_API_KEY` directly in untracked `.env.local` or the host secret manager.
2. Set `ATLAS_MODE=live` for the first diagnostic run.
3. Complete deploy → investigate and confirm the header changes to `LIVE GPT-5.6`.
4. Generate ProofPatch and confirm the header changes to `LIVE CODEX`.
5. Confirm Codex changes only `src/cache.js`, the pre-test fails, the post-test passes, and approval appears afterward.
6. Repeat with `ATLAS_MODE=hybrid`, deliberately invalidate a credential, and verify the visible replay fallback.

**Current gate:** the strict credentialed insurance run passed on 2026-07-20 with no replay fallback: 39 events in 65.3 seconds, evidence-linked investigation, Codex patch source, real red-to-green proof, approval-gated recovery, and postmortem. A deliberate timeout/fallback rehearsal and final recording are still required.

### Environment

```env
OPENAI_API_KEY=SET_LOCALLY
OPENAI_MODEL_REASONING=gpt-5.6
OPENAI_MODEL_FAST=gpt-5.6-terra
ATLAS_MODE=live
```

### Agent gate

- [ ] Investigator returns the expected root cause on the submission fixture.
- [ ] Every causal edge resolves to evidence.
- [ ] Claims are observed, inferred, or uncertain.
- [ ] Invalid structured output retries once and then falls back safely.
- [ ] UI receives named progress steps within 500 ms.
- [ ] Voice narration is evidence-grounded and contains no private chain-of-thought.

## 3. Real Codex ProofPatch setup

- [x] Add `@openai/codex-sdk`.
- Ensure `fixtures/checkout-service` is a controlled Git repository/worktree.
- Create a fresh temporary workspace for every run.
- Pass Codex the validated root cause, evidence, allowed files, and acceptance test objective.
- Stream Codex progress/file changes through the existing event contract.
- Use the committed incident-derived regression test as an immutable proof oracle; Codex may not weaken or edit it.
- Run the test before the candidate and require failure.
- Apply the candidate in the temporary workspace.
- Run the same test and full fixture suite; require success.
- Delete the workspace after success, failure, cancellation, or timeout.
- Keep recovery locked unless the complete proof gate passes.

**Acceptance:** the visible candidate is genuinely generated during a recorded Codex run, touches only permitted files, fails before, passes after, and does not modify the source fixture.

## 4. Record, replay, and hybrid reliability

- [x] Put every implemented GPT and Codex call behind one recorder interface.
- [x] Persist run-scoped events as JSONL with inter-event timing and path redaction.
- Record at least three known-good complete runs.
- Replay uses the same SSE/UI path as live mode.
- Hybrid mode applies per-stage timeouts and resumes from the last completed stage without duplicating events.
- Redact secrets, raw auth data, and machine paths before writing recordings.

```env
ATLAS_MODE=record  # create known-good artifacts
ATLAS_MODE=replay  # judge/local default
ATLAS_MODE=hybrid  # live hosted demo with fallback
```

**Acceptance:** replay completes 10/10 consecutive runs with no API key and inside the narrated video budget.

## 5. Supabase account, workspace, and Engineering Memory setup

Supabase now has two separate responsibilities:

1. **Professional identity boundary:** email/password Auth plus profile, workspace, membership, and project metadata. Supabase is required for every `/app` route; `/demo` remains the separate public evaluation path.
2. **Engineering Memory persistence:** optional server-side storage for incidents and reusable learning. Never part of the live SSE critical path.

Do not begin this section until the security gate in section 0 is complete.

### Browser-safe environment

```env
APP_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_ROTATED_PUBLISHABLE_KEY
```

Set the exact hosted origin in `APP_URL` for production. The browser-safe publishable key is constrained by authentication and RLS. Do not put a service-role key or database password in a `NEXT_PUBLIC_*` variable.

### Apply schemas in order

1. Review and apply `supabase/migrations/202607190001_atlas_memory.sql`.
2. Review and apply `supabase/migrations/202607190002_auth_workspaces.sql`.
3. Review and apply `supabase/migrations/202607190003_github_app.sql`.
4. Apply `supabase/migrations/202607200004_function_privileges.sql` to remove public execution from policy helper functions, including on projects that applied migration 002 earlier.
5. Run `npm run test:supabase-schema` and verify every expected table plus the anonymous-read boundary.
6. Run `npm run test:supabase-auth`; it creates two confirmed disposable users, proves automatic provisioning and bidirectional RLS isolation, then deletes only those generated records.

### Configure Auth

- Enable Email signup in the Supabase dashboard.
- Set the Site URL to the exact Atlas origin.
- Allow `<origin>/auth/callback` for local and hosted environments.
- Decide whether hosted signup requires confirmation before recording the demo.
- Configure custom SMTP before depending on invitation, confirmation, or recovery emails for judges.

Full route behavior, dashboard steps, security boundaries, and the test matrix are in [20_PROFESSIONAL_MVP_AND_AUTH.md](20_PROFESSIONAL_MVP_AND_AUTH.md).

### Professional account gate

- [x] Auth pages, callback, SSR cookie clients, protected middleware, and workspace shell exist.
- [x] `/demo` remains complete with Supabase disabled.
- [x] `/app` and `/app/control-room` fail closed to `/login` when Supabase or a valid user is absent.
- [ ] Fresh signup and email confirmation land on `/app` using rotated credentials.
- [ ] Password reset and sign-out pass from a clean browser.
- [ ] Two accounts cannot read or mutate one another's workspace/project rows.

### Optional Engineering Memory adapter

```env
ATLAS_STORAGE=supabase
SUPABASE_SERVICE_ROLE_KEY=SET_SERVER_ONLY_IF_REQUIRED
```

- [x] Define the `AtlasStore` interface and retain the bounded memory implementation.
- [x] Add a server-only Supabase adapter with ordered per-run writes.
- [x] Project incident, evidence, patch, verification, recovery, postmortem, and extracted memory asynchronously.
- [x] Add deterministic fingerprint retrieval and a visible `memory.recalled` event for a later matching run.
- Fall back immediately to memory on timeout/error and show “Memory running locally.”

### Persistent-memory gate

- [ ] A completed run survives an Atlas process restart.
- [ ] A later run retrieves one relevant prior memory.
- [ ] Anonymous clients cannot write privileged rows.
- [ ] Disabling persistence does not break the full workflow.

## 6. Controlled hosted checkout-service

### Target service

Create a separate `demo-target` service with:

- Healthy `v2.7.9` behavior.
- Injured `v2.8.0` cache namespace behavior.
- Verified repaired `v2.8.1` behavior.
- `/health`, `/metrics`, checkout, release activation, and bounded traffic endpoints.
- Run-scoped target state and cleanup.

### Synthetic traffic

- Generate actual bounded checkout requests.
- Measure latency, errors, and cache misses from those requests.
- Label all traffic and resulting telemetry synthetic.
- Stop traffic automatically when a run expires.

### Network and safety

- Host Atlas and the target as separate long-lived containers.
- Put target control endpoints on the host's private network.
- Authenticate internal control calls with a server-only secret.
- Accept no arbitrary repository, image, command, or package input.
- Rate-limit public scenario starts.

### Hosted-target gate

- [ ] Healthy target does not trigger an incident.
- [ ] Activating `v2.8.0` creates measured degradation.
- [ ] Target disconnection produces an explicit disconnected state.
- [ ] Patched activation creates measured recovery.
- [ ] Atlas says “stable again” only after healthy measurements arrive.

## 7. Container and hosting setup

- Add a production Dockerfile for Atlas.
- Add a production Dockerfile for `demo-target`.
- Pin Node and dependency versions.
- Configure health checks and restart policies.
- Configure Atlas and target private networking.
- Configure hosted environment variables in the platform secret manager.
- Set resource, timeout, and concurrency limits for temporary patch workspaces.
- Deploy the target first, then Atlas.
- Run migrations before enabling `ATLAS_STORAGE=supabase`.
- Never deploy the full Atlas process to serverless infrastructure.

**Acceptance:** a clean-browser judge can open the public URL, receives an isolated run, and completes the workflow without credentials or setup.

## 8. Automated and manual final tests

### Automated minimum

- Unit: run ID validation, deterministic metrics, detector thresholds, schemas, proof gate.
- Integration: API action → run-scoped bus → SSE event history.
- Isolation: deploy/reset two simultaneous runs with no leakage.
- Verifier: failure before, pass after, original fixture unchanged.
- Storage: memory/Supabase contract tests and outage fallback.
- E2E: complete replay from deploy to postmortem.

### Manual matrix

Execute every checklist in [17_HOSTED_DEMO_AND_TESTING.md](17_HOSTED_DEMO_AND_TESTING.md), including:

- 10/10 replay runs.
- Two-browser isolation.
- Clean clone under five minutes.
- Hosted measured injury and recovery.
- Supabase restart persistence and outage fallback.
- OpenAI timeout fallback.
- Codex failure keeps recovery locked.
- SSE reconnect restores only the caller's run.
- Secret scan over files and Git history.

## 9. Three-minute demo preparation

Use [09_DEMO_SCRIPT.md](09_DEMO_SCRIPT.md) as the timing authority.

- Record at 1280×800 or another clear 16:10 viewport.
- Use the hosted hybrid run only after recording a known-good fallback.
- Keep a complete replay video as insurance.
- Show the system body and voice, measured injury, evidence timeline, TimeShift, Codex diff, red/green proof, approval, measured recovery, and memory.
- Voiceover must explicitly explain how GPT-5.6 and Codex are used.
- Do not show secrets, dashboards containing keys, terminal history, or misleading enterprise claims.
- Keep final YouTube video under three minutes and public.

## 10. Submission setup

- Freeze features before final recording.
- Complete README setup, supported platforms, hosted URL, sample-data explanation, and real-vs-seeded table.
- Add screenshots and exported architecture diagram.
- Verify repository is public with MIT license, or share private access with required judge accounts.
- Run `/feedback` in the primary Codex build task and save its session ID.
- Fill Devpost category, description, video, repository, hosted URL, and session ID.
- Submit by the internal 3:00 PM PT target, leaving two hours of buffer.
- Reopen the submitted entry and verify every URL from a signed-out browser.

## Current automated gate — 2026-07-19

The local replay gate passes: lint, contracts, TypeScript, production build, zero-vulnerability dependency audit, real fixture red-to-green proof, and 10/10 HTTP/SSE journeys. The live GPT/Codex insurance run, hosted URL, screenshots/video, `/feedback` ID, and Devpost confirmation remain operator-owned blockers. Optional Supabase, GitHub App registration, and separate hosted-target work must not delay those blockers.

## 11. Final go/no-go gate

### Required to submit

- [ ] Complete replay works from a clean clone without credentials.
- [ ] GPT-5.6 and Codex usage shown honestly in the product/video.
- [ ] Real incident-derived red/green verification.
- [ ] Recovery remains approval-gated and rollback-free.
- [ ] Every causal claim shown in the video links to evidence.
- [ ] Synthetic telemetry is labelled.
- [ ] No secrets in repository or media.
- [ ] Video, repository, README, `/feedback` ID, and submission form are complete.

### Required for the hosted claim

- [ ] Controlled target receives real synthetic requests.
- [ ] Degradation and recovery are measured from the target.
- [ ] Concurrent judge runs are isolated.
- [ ] Hosted URL works from a clean browser.

### Required for the persistent-memory claim

- [ ] Supabase adapter passes `npm run test:supabase-persistence -- <atlas-url>` after migration and credential rotation.
- [ ] Completed memory survives restart.
- [ ] Similar prior incident is retrieved in the UI.
- [ ] Database outage demonstrably falls back to memory.

If a claim's gate is not satisfied, remove that claim from the video and submission rather than presenting planned architecture as implemented.
