# Atlas — Demo Script (3-minute video)

**Recording setup:** 1280×800 viewport, replay mode (`ATLAS_MODE=replay`), clean browser profile, script rehearsed ≥5 times, screen + voiceover recorded separately if needed. Audio MUST explicitly cover how Codex and GPT-5.6 were used (submission requirement).

## Cold open — 0:00–0:20 (the hook)

> "This is Atlas — an autonomous software delivery operating system. Deployments fail every day, and engineers burn hours across GitHub, Datadog, and Slack reconstructing why. Watch what happens when I deploy a broken release."

Screen: control room, healthy, v2.8.0 staged. Click **Deploy release**.

## Act 1 — Deploy & incident — 0:20–0:50

- 0:20 Release Commander risk card: "Atlas already flags this as high risk — a cache migration plus a feature flag on the checkout path. We deploy anyway."
- 0:30 Flight Recorder streams events: build, migration, flag `cache_v2` on.
- 0:40 Metrics degrade — latency 240→842ms, checkout errors 7.8%, dashboard flips red. "Checkout is failing. Normally this is where the 2am archaeology begins. Atlas opens an investigation instead."

## Act 2 — Investigation & timeline — 0:50–1:30

- 0:50 Streaming checklist: reading commits, comparing metric windows, checking flags, eliminating suspects. "GPT-5.6 is reasoning over the flight record, the diff, logs, and metrics — live."
- 1:10 Causal timeline materializes: deploy → migration → flag → cache stampede → latency → checkout failures. "Every edge is evidence-linked — observed, inferred, or uncertain. Click any node and see the commit or metric window behind it."
- 1:25 Root cause card: flag enabled cache path whose migration left keys cold → stampede.

## Act 3 — TimeShift — 1:30–1:55 (signature moment)

- 1:30 Click "What if `cache_v2` was never enabled?"
- 1:35 Green counterfactual branch draws itself; metrics stay flat; verdict: **Incident prevented — confidence 87%**.
- Voiceover: "This is TimeShift. Atlas doesn't just summarize the incident — it understands the causal structure well enough to replay an alternate timeline and tell you which intervention would have prevented it."

## Act 4 — ProofPatch & recovery — 1:55–2:35

- 1:55 "Atlas hands the root cause to Codex." Patch pane: scoped diff (cache warm-up + guarded flag), generated tests.
- 2:10 Sandbox run: red failing test before, green after. "Codex generated the fix AND the tests, and proved them in a sandbox before any human looked at it. I just review and approve."
- 2:25 Approve → patched redeploy → dashboard sweeps back to green. RECOVERED.

## Close — 2:35–3:00

- 2:35 Postmortem screen: already written, evidence-linked, includes the TimeShift prevention insight.
- Voiceover: "Built in four days almost entirely inside Codex, with GPT-5.6 powering risk analysis, investigation, counterfactual reasoning, and the postmortem — and Codex generating the app itself plus the verified patches you saw. Atlas turns hours of incident response into minutes. The engineer supervises. Not debugs."
- End card: **Atlas — deploy. break. recover. in minutes.** + repo URL.

## Fallback plans

- Replay mode guarantees determinism; if a take stumbles, restart scenario via `npm run demo:reset`.
- Backup: full pre-recorded run captured on Day 3 (before polish day) as insurance.
- If a live-AI segment is wanted for authenticity, do ONE (TimeShift free-text query) with the cached answer as instant fallback.

## Shot checklist for screenshots (Devpost gallery)

Control room healthy · risk card · red incident state · investigation streaming · causal timeline · TimeShift branch · patch diff + green sandbox · recovered dashboard · postmortem. (≥8 shots, 16:10.)
