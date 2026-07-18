# Atlas build conventions

## Project

Atlas — the AI Operating System for Software Delivery. OpenAI Build Week 2026, Developer Tools track, deadline **Jul 21 5:00 PM PT**. The full spec is in `docs/` — read [docs/00_VISION.md](docs/00_VISION.md) and [docs/04_TECHNICAL_DESIGN.md](docs/04_TECHNICAL_DESIGN.md) first. [docs/13_HACKATHON_STRATEGY.md](docs/13_HACKATHON_STRATEGY.md) is the scope authority: if a task isn't on the must-have list, question it.

## Stack (decided — don't relitigate)

Single Next.js 15 App Router app, TypeScript everywhere, `@openai/agents` (Agents SDK) for the multi-agent graph, `@openai/codex-sdk` for ProofPatch, SSE via route handler + in-process bus, shadcn/ui + Tailwind dark theme, SQLite local accounts for zero-setup MVP development, and Supabase for hosted account/workspace metadata plus optional Engineering Memory. Run state and the replay-critical event stream remain in memory so `/demo` works without credentials or database availability. Run with `next start` locally — never serverless. Models: `gpt-5.6` for Investigator/TimeShift, `gpt-5.6-terra` elsewhere and during dev rehearsals.

Recovery has one product path: a human approves a verified patched redeploy. Atlas does not expose or automatically execute rollback.

Each browser gets an isolated `runId`; never publish events into a global run. The in-memory store is `Map<runId, RunState>` with TTL/size bounds so multiple judges can use a shared instance without seeing one another's events.

Keep the access boundary absolute: `/demo` is the only no-login product experience. `/app` and every `/app/*` route require a database-validated local user or server-validated Supabase user; never add preview sessions, bypass links, query flags, or unauthenticated fallbacks into private workspace routes. Never put the service-role key in browser code or a `NEXT_PUBLIC_*` variable.

## Working agreements

- Keep the primary user journey ([docs/14_USER_JOURNEY.md](docs/14_USER_JOURNEY.md)) demonstrable end-to-end at all times.
- Record/replay is load-bearing: every agent/Codex call goes through the recorder middleware. `ATLAS_MODE=replay` must work with no API key.
- All agent outputs validate against zod schemas in `lib/agents/schemas.ts`; contracts are documented in [docs/07_API_SPEC.md](docs/07_API_SPEC.md).
- Every AI causal claim carries one or more `EvidenceRef` source links. Causal claims—not evidence sources—are classified as `observed | inferred | uncertain`. No unsupported claims.
- Synthetic telemetry is labeled synthetic in the UI, always.
- Agents propose; only the user approves code or operational changes (deploy, patch, recovery).
- Record major decisions in [docs/DECISION-LOG.md](docs/DECISION-LOG.md); update [docs/10_BUILD_LOG.md](docs/10_BUILD_LOG.md) daily (submission-critical).
- Never commit API keys, private data, or unlicensed third-party assets. `.env.local` stays untracked.
- No "Loading..." spinners — streaming checklists of named steps (see [docs/08_UI_UX.md](docs/08_UI_UX.md)).

## Definition of done for a demo slice

1. A judge can start it from the README.
2. The happy path works with seeded sample data in replay mode.
3. Loading, empty, error states are intentional.
4. It's narratable in the 3-minute video ([docs/09_DEMO_SCRIPT.md](docs/09_DEMO_SCRIPT.md)).
5. It has at least one meaningful acceptance check (schema validation, fixture eval, or smoke test).

## Before submission

Verify against [docs/12_SUBMISSION.md](docs/12_SUBMISSION.md): README, replay-mode judge path, public repo/judge access, <3-min video covering Codex AND GPT-5.6 usage, Codex `/feedback` session ID.
