# Atlas — Judging Strategy

Judges: Thibault Sottiaux (Head of Product & Platform), Kath Korevec, Tara Seshan (Product Staff), Leah Belsky (VP Education), Peter Steinberger (Technical Staff). Mostly product-minded people at OpenAI — they will value a coherent product experience and *real, visible* Codex/GPT-5.6 usage over raw feature count. Peter Steinberger in particular will smell a fake demo instantly — the honesty split (real AI reasoning over deterministic fixtures, labeled as such) is our defense.

Stage One is a viability screen (fits theme, uses required tools). Stage Two weights four criteria equally.

## Criterion 1 — Technological Implementation
*"How thoroughly and skillfully does the project use Codex? Does the code reflect genuine effort and a working, non-trivial implementation?"*

What we show:
- ✅ **Codex used twice-over:** (a) the app itself is built inside Codex (build log + `/feedback` session ID), and (b) **Codex is embedded in the product** via `@openai/codex-sdk` — it repairs an isolated source file against an immutable incident-specific regression test, with progress streamed into the UI. Codex is forbidden from editing or weakening the test.
- ✅ Official OpenAI Agents SDK Investigator with five controlled read-only evidence tools, streamed progress, and a Zod-validated causal result. Do not claim implemented handoffs or tracing screenshots unless they are captured before submission.
- ✅ GPT-5.6 structured output for the live Investigator: five controlled read-only evidence tools produce a Zod-validated causal timeline. Seeded risk, TimeShift, and postmortem stages are deterministic and share the same validated event contract.
- ✅ Real sandboxed verification: the native Node regression test actually runs before and after; results are real.
- ✅ Record/replay engineering (judges can run the full experience with no API key).

## Criterion 2 — Design
*"A complete, coherent product experience — not just a technical proof of concept."*

What we show:
- ✅ One continuous product loop with a clear start (Deploy), middle (investigation), and end (recovered + postmortem) — not a chatbox.
- ✅ Control-room UI with intentional loading/empty/error states; streaming checklists instead of spinners; animated state transitions.
- ✅ Evidence drawers, approval gates, autonomy framing — the product looks *safe*, not reckless.
- ✅ Runnable by a judge in <5 min from README, no API key needed in replay mode.

## Criterion 3 — Potential Impact
*"A credible, specific case for solving a real problem for a real audience."*

What we show:
- ✅ Specific audience: on-call engineers and platform teams; personas in [02_PRD.md](02_PRD.md).
- ✅ Quantified pain: investigation dominates MTTR; downtime $5k–9k/min; postmortems skipped.
- ✅ The demo *demonstrates* the claim end-to-end rather than asserting it: hours → minutes, shown live.
- ✅ Market validation without self-sabotage: "this category raised $500M+ in 18 months (Resolve.ai at $1B) — and none of them close the loop" (see [COMPETITIVE-LANDSCAPE.md](COMPETITIVE-LANDSCAPE.md)).

## Criterion 4 — Quality of the Idea
*"How creative and novel is the concept and does the project differ from existing concepts?"*

Our differentiation script (backed by the competitive research):
1. **The closed loop is the composition we can defend.** Sentry, Datadog, Resolve, Harness, incident.io, and others overlap substantially with individual stages. In the products reviewed, we did not find Atlas's exact risk → evidence → counterfactual → verified patch → supervised recovery → postmortem flow demonstrated as one unbroken workflow.
2. **Incident-specific regression oracle as the gate.** The implemented claim—do not broaden it—is that Atlas converts the seeded incident contract into an immutable behavioral regression oracle, demonstrates it red before remediation, prevents Codex from modifying it, and demonstrates the identical test green before approval. The current MVP does **not** dynamically generate a new test. Verification loops themselves are not novel (see §Pre-empt below); our defensible value is the incident-to-proof-to-supervised-recovery continuity.
3. **TimeShift counterfactual replay.** The claim that survives cleanest. No shipping product lets an engineer point at a real production incident and ask "what if we hadn't enabled that flag." Claim *product* novelty, not *conceptual* novelty — counterfactual RCA is published research (NetCause, arXiv 2606.13543; Causal Agent Replay, arXiv 2606.08275) and a technical judge may know it.
4. **Risk wired to investigation.** "We flagged this deploy HIGH risk pre-release — for exactly the reason that broke."

## Pre-empt: name the prior art before a judge does

Non-negotiable. Two of our original claims are refutable in one web search (see [COMPETITIVE-LANDSCAPE §F](COMPETITIVE-LANDSCAPE.md#f-second-research-pass-2026-07-19--prior-art-that-breaks-our-original-claims)).

1. **OpenAI Aardvark / Codex Security** — reproduce-in-sandbox → Codex patch → re-verify. Our host shipped ProofPatch's epistemology 16 months ago. **Say it first:** "Aardvark proves exploitability from a commit; Atlas proves regression from a production incident signal."
2. **Argo Rollouts self-healing demo** (FOSDEM/ArgoCon 2026, on YouTube) — deploy → LLM canary analysis → auto-rollback → RCA issue → coding agent → PR → redeploy. **Say it first:** "they never gate on a proven fix and never predict risk."
3. **Aurora** (Apache-2.0) — investigate → PR → auto-postmortem from the reasoning trace. Our postmortem stage is our weakest novelty; it only differentiates because it contains a *verified* fix and a *counterfactual*.
4. **SWE-bench grades on `FAIL_TO_PASS`.** Red→green is a benchmark metric, not an invention. Never imply otherwise.

A "What already exists" slide that honestly marks five projects' coverage, then shows the two columns nobody fills, is far more persuasive than an unqualified novelty claim — and it is the only thing that survives a judge who knows this space.

## Anti-patterns to avoid (things that lose points)

- ❌ Claiming we out-investigate Datadog/Traversal — concede it; our wedge is the loop.
- ❌ Hiding the simulation — label synthetic telemetry; judges respect honesty and punish fakery.
- ❌ Feature sprawl — every screen not in the 3-minute demo is wasted effort.
- ❌ A chat interface as the primary surface — chat is 2024; workflow is the story.
- ❌ Unexplained Codex usage — the README must show *where* Codex accelerated us and where humans decided (explicit submission requirement).

## Evaluation fixtures (rigor evidence)

Five incident fixtures (flag cache stampede, bad migration, N+1 regression, dependency bump, config typo). Scored on: event-extraction completeness, causal-ordering accuracy, unsupported-claim rate (target 0), counterfactual consistency, patch-matches-root-cause, time-to-brief. Deterministic schema/evidence-ref checks + small human rubric. Publishing our own eval mirrors what Datadog does with Bits AI — rigor as a feature.
