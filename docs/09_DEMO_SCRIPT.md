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

- 0:50 Streaming checklist: reading commits, comparing metric windows, checking flags, eliminating suspects. "In the live path, GPT-5.6 reasons over five controlled evidence tools. This recorded judge path replays that validated result so the demo remains deterministic."
- 1:10 Causal timeline materializes: deploy → migration → flag → cache stampede → latency → checkout failures. "Every edge is evidence-linked — observed, inferred, or uncertain. Click any node and see the commit or metric window behind it."
- 1:25 Root cause card: flag enabled cache path whose migration left keys cold → stampede.

## Act 3 — TimeShift — 1:30–1:55 (signature moment)

- 1:30 Click "What if `cache_v2` was never enabled?"
- 1:35 Green counterfactual branch draws itself; metrics stay flat; verdict: **Incident prevented — confidence 87%**.
- Voiceover: "This is TimeShift. For this seeded incident, Atlas deterministically replays the validated causal model with the feature flag held off and shows the alternate metric path."

## Act 4 — ProofPatch & recovery — 1:55–2:35

- 1:55 "Atlas hands the root cause and an immutable incident regression test to Codex." Patch pane: one-file scoped diff (safe legacy-key fallback).
- 2:10 Sandbox run: the same test is red before and green after. "Codex can change only the allowed source file—it cannot edit or weaken the test. Atlas independently reruns that same incident-specific test before I can approve anything."
- 2:25 Approve → patched redeploy → dashboard sweeps back to green. RECOVERED.

## Close — 2:35–3:00

- 2:35 Postmortem screen: already written, evidence-linked, includes the TimeShift prevention insight.
- Voiceover: "Built almost entirely inside Codex. GPT-5.6 powers the live evidence-linked investigation; Atlas's deterministic TimeShift and postmortem stages consume the same validated event record; and Codex repairs isolated source against an immutable regression test. Atlas turns fragmented incident response into one supervised workflow."
- End card: **Atlas — deploy. break. recover. in minutes.** + repo URL.

## Fallback plans

- Replay mode guarantees determinism; if a take stumbles, restart scenario via `npm run demo:reset`.
- Backup: full pre-recorded run captured on Day 3 (before polish day) as insurance.
- The submitted take should use replay mode. If recording a separate technical appendix, show the already-verified strict live Investigator/Codex path and label it clearly.

## Shot checklist for screenshots (Devpost gallery)

Control room healthy · risk card · red incident state · investigation streaming · causal timeline · TimeShift branch · patch diff + green sandbox · recovered dashboard · postmortem. (≥8 shots, 16:10.)
