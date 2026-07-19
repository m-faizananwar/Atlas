# Atlas — Hackathon Strategy (internal focus guide)

Last reviewed: 2026-07-18. Deadline: **Jul 21, 5:00 PM PT** (Jul 22, 5:00 AM GMT+5) — ~3.5 build days.

## North star

**Build the most compelling 3-minute demo, not the most features.** With 35,000+ participants, judges must understand Atlas in the first 30 seconds. First video sentence: *"This is an autonomous software delivery operating system. Watch what happens when I deploy a broken release."*

## What the judges actually score (equal weights)

| Criterion | Our proof |
|---|---|
| Technological implementation | Codex embedded in the product and used to build it; Agents SDK GPT-5.6 Investigator; typed evidence; immutable red-to-green sandbox proof |
| Design | One coherent loop with a start, progress, result, next action; streaming states; no spinners |
| Potential impact | Specific persona + quantified pain, demonstrated (not asserted) end-to-end |
| Quality of idea | TimeShift counterfactual (leads) + immutable incident-specific regression oracle as the fix gate + the loop that connects them (see COMPETITIVE-LANDSCAPE §F for calibrated claims) |

## Must-have (the demo IS the product)

1. Deploy simulation + control room dashboard
2. Streaming AI investigation + causal timeline with evidence links
3. ProofPatch: immutable test red + Codex-generated source patch + identical test green in a real sandbox
4. TimeShift counterfactual (curated chips at minimum)
5. Recovery + auto-postmortem
6. Record/replay demo mode (no-API-key judge experience)
7. Beautiful UI (prototype's control-room aesthetic)
8. Hosted judge path: Atlas supervises our controlled `checkout-service` target receiving synthetic traffic; each judge gets an isolated run.

## Professional shell (implemented, never demo-critical)

Local/Supabase account providers protect every `/app/*` route. A real GitHub App can connect a workspace repository, and authenticated ProofPatch can operate on that connected repository. These surfaces demonstrate a credible MVP after the judge sees `/demo`; database, GitHub, and Docker availability must never block the public replay.

## Nice-to-have (only if ahead of schedule)

Supabase-backed cross-run Engineering Memory (memory fallback remains mandatory) · Release Commander live call (else static risk card) · free-text counterfactuals · architecture graph · eval fixture harness · Agents SDK tracing screenshots in README.

## Explicitly NOT building

Billing, enterprise organization/permission administration, mobile, arbitrary observability integrations, and broad multi-repo automation. Do not expand the implemented account/GitHub shell beyond what the core story needs.

## Daily milestones

| Day | Target | Exit criterion |
|---|---|---|
| **Sat Jul 18** | Scenario engine + fixture repo + SSE bus + skeleton UI | Deploy → incident renders end-to-end with fixture data |
| **Sun Jul 19** | Investigator agent + streaming feed + charts + causal timeline | The 70%-compelling demo exists; record first insurance run |
| **Mon Jul 20** | Codex ProofPatch + Verifier + TimeShift + postmortem + record/replay hardened | Full loop 10/10 in replay; screenshots taken; backup video recorded |
| **Tue Jul 21** | POLISH ONLY: animations, README, video, submission | Submitted by 3:00 PM PT |

**Cut order if behind:** free-text counterfactual → live Release Commander → architecture graph → NEVER the investigation or the patch beat.

## Risk log

| Risk | Likelihood | Mitigation |
|---|---|---|
| Codex patch flaky on stage | Med | Codex-friendly planted bug; hybrid replay splice; recorded diff + live tests fallback |
| API outage / rate limits during recording | Med | Replay mode is a day-1 feature; record 3 good runs Sunday night |
| Scope creep (adding features Day 3-4) | High | This document. Re-read it daily. |
| `/feedback` session unrepresentative | Med | Do the bulk of the build in ONE long Codex session from Day 1 |
| Demo overruns 3:00 | Med | Rehearse ≥5×; counterfactual beat is skippable live |
| Devpost/upload failures at deadline | Low | Submit by 3:00 PM PT, 2h buffer |
| Hosted target or Supabase is unavailable | Med | Local replay remains a complete judge path; Atlas event streaming never depends on Supabase |
| Public sandbox is abused | Med | Fixed fixture only, per-run temp workspace, command allowlist, limits, TTL cleanup, no arbitrary repo input |

## Codex discipline (submission-critical)

- Start ONE primary Codex session today; do most core-functionality work in it; run `/feedback` at the end for the session ID.
- Keep [10_BUILD_LOG.md](10_BUILD_LOG.md) updated daily: what Codex generated, what GPT-5.6 designed, what humans decided. This writes the README's "How Codex was used" section for free.
- Screenshot the Agents SDK tracing dashboard mid-build (extra implementation evidence).

## Honesty guardrails

- Synthetic telemetry labeled synthetic, always.
- Never claim "100% root cause guaranteed" or better investigation than incumbents; the wedge is the closed loop.
- No competitor UI copying, brand assets, or proprietary text. Patterns inspire; pixels don't.
