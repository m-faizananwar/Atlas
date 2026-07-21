# Atlas - User Journey & Wow Moments

*This journey IS the demo video. One story; everything flows.*

## The journey

```
Sam (on-call engineer) opens the Control Room
        ↓
Presses DEPLOY on release v2.8.0 (cache migration + feature flag)
        ↓
Release Commander: "HIGH risk - migration + flag on the checkout hot path"   ← foreshadowing
        ↓
Deploys anyway. Flight Recorder streams: build ✓ migrate ✓ flag cache_v2 ON
        ↓
Latency 240ms → 842ms. Checkout errors 7.8%. Dashboard flips RED.            ← WOW #1
        ↓
Atlas auto-opens an investigation. Streaming checklist:
  ✓ Reading 14 commits   ✓ Comparing metric windows
  ✓ Checking feature flags   → Found correlation: cache_v2 ↔ p95 latency
        ↓
Causal timeline materializes node-by-node with evidence links               ← WOW #2
  deploy → migration → flag → cold cache stampede → latency → checkout fails
        ↓
Root cause card: statement + confidence + evidence. Suspects eliminated
shown struck-through.                                                        ← WOW #3
        ↓
Sam asks TimeShift: "What if cache_v2 was never enabled?"
Green counterfactual branch draws itself. "Incident prevented - 87%"        ← WOW #4
        ↓
ProofPatch: Atlas locks an incident-specific regression test; Codex may edit
only the scoped source file. Same test: red → patch → green.                 ← WOW #5
        ↓
Sam clicks Approve. Patched redeploy. Dashboard sweeps back to GREEN.        ← WOW #6
        ↓
Postmortem already written - root cause, impact, the TimeShift prevention
insight, follow-ups. Sam copies it to the incident channel. Done.            ← WOW #7
```

## The wow moments, ranked by judge impact

1. **WOW #5 - red test → green test.** Atlas *proved* the Codex repair against an immutable behavioral oracle tailored to the seeded incident. The test exists before Codex starts and cannot be edited by it.
2. **WOW #4 - TimeShift branch.** The alternate timeline drawing itself is the screenshot of the submission.
3. **WOW #1 - the break.** Instant, visceral, sets up everything.
4. **WOW #2 - timeline materializing.** "Watch the AI think" - the pattern judges love.
5. **WOW #6 - red→green recovery sweep.** The emotional resolution.
6. **WOW #3 - eliminated suspects.** Proves reasoning, not pattern-matching.
7. **WOW #7 - free postmortem.** The "and it does your paperwork" close.

## Emotional arc (for the voiceover)

Confidence ("deploying") → dread ("it's breaking, we've all been here") → relief ("something competent is on it") → awe ("it can see timelines that didn't happen") → trust ("it proved the fix") → resolution ("green again, paperwork done").

The demo works when a judge who has been on call *feels* the 2am pager in Act 1 and the "I want this" in Act 4.
