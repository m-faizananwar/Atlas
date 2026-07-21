# Atlas — Demo Script (3-minute video)

**This is the script to record from.** Read the `SAY:` lines out loud in your own
voice — contractions, plain speech, like you're showing a colleague, not reading
a brochure. Judges may stop at 3:00, so the two required names — **Codex** and
**GPT-5.6** — appear in the first 60 seconds and again at the close, each time
with *what they actually did*, not just "we used AI."

**Recording setup:** 1280×800 viewport · `/demo` on the live URL (or replay mode
locally) · clean browser profile · rehearse the run twice so the clicks land on
the beat. Record screen and voiceover together if you can; the voiceover is a
submission requirement.

---

## 0:00–0:15 — Cold open (the hook)

**SAY:** "Every engineer knows this moment. A deploy goes out, something breaks,
and you lose the next two hours jumping between GitHub, your dashboards, and
Slack trying to figure out what you just did. Atlas does that part for you. Let
me show you — I'm going to ship a release I already know is broken."

**SCREEN:** Control room, healthy, v2.8.0 staged. Click **Deploy release**.

---

## 0:15–0:45 — Deploy and break

**SAY:** "Before it even ships, Atlas flags the risk — a cache migration landing
at the same time as a feature flag on the checkout path. I'm shipping it anyway."

**SCREEN:** Risk card → flag `cache_v2` flips on → Flight Recorder streams build,
migration, flag events → metrics degrade (latency 240→842 ms, checkout errors
7.8%), board flips **red**.

**SAY:** "And there it goes — latency climbing, checkout errors spiking, the whole
board red. Normally this is where the 2 a.m. archaeology starts. Atlas opens an
investigation instead."

---

## 0:45–1:25 — Investigation (this is GPT-5.6)

**SAY:** "This investigator is running on **GPT-5.6**. It isn't guessing from a
prompt — it's reasoning over five real evidence tools: the commits, the metric
windows, the feature flags, the deploy timeline. You can watch it rule suspects
out as it goes."

**SCREEN:** Streaming checklist → causal timeline materializes: deploy → migration
→ flag → cache stampede → latency → checkout failures.

**SAY:** "And it lands the causal chain — the flag switched on a cache path whose
migration left the keys cold, that triggered a stampede, the stampede spiked
latency, and checkout fell over. Every edge here is linked to real evidence.
Click any node and you get the exact commit or metric window behind it. Nothing
is invented — if it doesn't have proof, it says so."

**SCREEN:** Click one node to reveal the underlying commit/metric.

---

## 1:25–1:45 — TimeShift (signature moment)

**SAY:** "Before I fix it — one question. What if that flag had never gone on?"

**SCREEN:** Click **"What if `cache_v2` was never enabled?"** → green counterfactual
branch draws itself, metrics stay flat.

**SAY:** "That's TimeShift. Atlas replays the same validated causal model with the
flag held off, and the metrics stay flat. Incident prevented — 87% confidence.
That's your postmortem insight, written before the fix even lands."

---

## 1:45–2:25 — ProofPatch (this is Codex)

**SAY:** "Now the fix. Atlas hands the root cause and an incident-specific
regression test to **Codex**."

**SCREEN:** Patch pane → one-file scoped diff (safe legacy-key fallback).

**SAY:** "Codex writes a scoped patch — one file, a safe fallback for those cold
keys. And here's the part that matters: it runs in a sandbox where Codex can
touch only that one source file. It cannot edit or weaken the test. Atlas reruns
that exact test itself — red before, green after — so the proof isn't Codex's
word, it's independent."

**SCREEN:** Sandbox run: same test red → green. Click **Approve** → patched
redeploy → dashboard sweeps back to green. **RECOVERED.**

**SAY:** "I approve it, it redeploys, and the board comes back to green."

---

## 2:25–2:45 — "This is real" (the proof that closes the deal)

**SAY:** "And this isn't a demo toy. Point Atlas at a real GitHub repo and it does
exactly the same thing — for real. This is an actual pull request Codex opened
on a production app, after Atlas cloned it, reproduced a real build failure in an
isolated container, and proved the fix red-to-green. A real PR. Not a screenshot."

**SCREEN:** Switch to the browser tab already open on **Flowra PR #2**
(`github.com/m-faizananwar/Flowra/pull/2`). Scroll the diff and the Atlas summary.

---

## 2:45–3:00 — Close and attribution

**SAY:** "So — GPT-5.6 runs the live, evidence-grounded investigation. Codex
repairs real code against a test it's not allowed to cheat. And Atlas itself was
built almost entirely inside Codex. Deploy, break, recover — in minutes, with the
evidence to back every step. That's Atlas."

**SCREEN:** End card — **Atlas — deploy. break. recover. in minutes.** + repo URL.

---

## Why this order works

- **Both required names land before 2:00** and again at the close — a judge who
  stops at three minutes still hears exactly how Codex and GPT-5.6 were used.
- **The real Flowra PR is the climax**, not a footnote. It's the one thing a
  slick replay can't fake, and it's already live — showing it is zero-risk.
- **Attribution is specific every time:** GPT-5.6 = live reasoning over five
  evidence tools; Codex = sandboxed repair against an immutable test + a real PR;
  Codex also built the app. Never the bare phrase "we used AI."

## Fallback plans (in case a take stumbles)

- The main loop runs in replay mode — deterministic. If a take stumbles, reset
  with `npm run demo:reset` and go again.
- The Flowra PR **already exists** — the 2:25 segment is just showing a live web
  page, so there is nothing to fail. If you'd rather not switch tabs on camera,
  drop in a full-frame screenshot of PR #2 instead.
- Keep one clean full-run recording as insurance before you start polishing takes.

## Screenshot checklist (Devpost gallery, ≥8 shots, 16:10)

Control room healthy · risk card · red incident state · investigation streaming ·
causal timeline with an evidence node open · TimeShift green branch · patch diff +
green sandbox · recovered dashboard · postmortem · **the real Flowra PR #2**.
