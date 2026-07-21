# Atlas - Vision

> **The AI Operating System for Software Delivery.**

## Mission

Reduce production incidents from hours to minutes through autonomous investigation, evidence-backed reasoning, and verified remediation - with an engineer supervising every consequential action.

## The problem

Deployments are becoming easier. Debugging them isn't.

When a release goes wrong today, an engineer jumps between:

- GitHub (what changed?)
- CI (what ran?)
- Datadog / Grafana (what do the metrics say?)
- Sentry (what's throwing?)
- Feature flag dashboards (what was toggled?)
- Slack (who knows anything?)

…trying to manually reconstruct a causal chain that the machines already witnessed. Mean-time-to-resolution is dominated by *investigation*, not by writing the fix. Industry postmortems consistently show 70–80% of incident time is spent figuring out **what happened and why** - the fix itself is often a one-liner.

## The vision

Deploy software. If something goes wrong:

1. **Atlas investigates** - it replays the deployment's flight record and reconstructs the causal chain: deploy → migration → feature flag → cache miss → latency → checkout failures.
2. **Atlas reasons with evidence** - every causal claim links back to a commit, log line, metric window, or flag change. Claims are labeled *observed*, *inferred*, or *uncertain*.
3. **Atlas explores alternate timelines** - "What if we never enabled the feature flag?" (TimeShift, our counterfactual replay).
4. **Atlas generates a verified fix** - Codex repairs narrowly scoped source against Atlas's immutable incident-specific regression test; the identical test must fail before and pass after (ProofPatch).
5. **Atlas prepares recovery** - verified patch, blast-radius summary, and an approval-gated redeploy.
6. **Atlas writes the postmortem** - before the incident channel has finished arguing.

The engineer **supervises. Not debugs.**

## The five pillars (one story, five stages)

These are not five features - they are the five stages of a single incident lifecycle:

| # | Pillar | Stage | What it does |
|---|--------|-------|--------------|
| 1 | **Release Commander** | Before deploy | Predicts deployment risk from the diff, migration surface, and flag changes |
| 2 | **Flight Recorder** | During deploy | Records every deployment event with timestamps, actors, and evidence |
| 3 | **Production Investigator / TimeShift** | Incident | Reconstructs the causal timeline; simulates counterfactual "what-if" timelines |
| 4 | **ProofPatch** | Remediation | Generates a scoped patch against an immutable regression test, verified red-to-green before human review |
| 5 | **Engineering Memory** | After | Explains *why* with evidence; writes the postmortem and accumulates learnings |

## North star

**Build the most compelling three-minute demo, not the most feature-heavy system.**

Every task must trace back to one question: *does this make the deploy → incident → investigation → verified fix → recovery story land harder in the first 30 seconds?*

## Product principles

1. **Evidence before confidence.** No causal claim without a linked source. Uncertainty is displayed, never hidden.
2. **One repository deeply understood** beats ten shallow integrations.
3. **Human approval before consequence.** Atlas proposes; the engineer approves patches and deploys.
4. **Synthetic telemetry is labeled synthetic.** We never pretend demo fixtures are real production data.
5. **Make the AI visible.** Streaming investigation progress, agent handoffs, and Codex-generated patches are part of the product surface, not hidden plumbing.

## Hackathon scope (OpenAI Build Week, due Jul 21 2026 5pm PT)

- **Track:** Developer Tools
- **In scope:** One seeded repository (`checkout-service`), one deterministic incident scenario driven by fixtures, the full five-stage loop, a polished streaming dashboard.
- **Professional MVP shell:** real local/Supabase accounts, protected workspaces, and a GitHub App connection are implemented around the core demo. They remain outside the public judge loop, so `/demo` never depends on account, database, or GitHub availability.
- **Out of scope:** Billing, enterprise permissions, arbitrary observability integrations, and mobile. (See [13_HACKATHON_STRATEGY.md](13_HACKATHON_STRATEGY.md).)

## Why now

- Coding agents (Codex) can now generate *and verify* real patches autonomously - the remediation half of the loop was impossible to demo credibly a year ago.
- GPT-5.6-class reasoning makes causal reconstruction from heterogeneous evidence (diffs + logs + metrics + flags) reliable enough to show live.
- The "AI SRE" category is crowded (see [COMPETITIVE-LANDSCAPE.md](COMPETITIVE-LANDSCAPE.md)). In the products reviewed, we did not find Atlas's exact **supervised closed loop** from release risk through counterfactual analysis, verified fix, recovery, and postmortem as one continuous workflow.
