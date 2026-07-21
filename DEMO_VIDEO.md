# Atlas — Demo Video Script

A record-ready, scene-by-scene script for the ~3-minute demo video. Every "SHOW"
step points at a UI element that actually exists and is live. Read the **SAY**
lines aloud; do the **SHOW** actions; **ON-SCREEN** is what should appear so you
know it worked.

---

## Video requirements (Devpost / OpenAI Build Week — confirm on the submission page)

- **Length:** ≤ 3 minutes. Judges stop watching at 3:00 — do not run over.
- **Content:** the project *functioning*, not slides. Show it working.
- **Upload:** YouTube or Vimeo, **public or unlisted** (not private), link on Devpost.
- **Audio:** clear English narration. No copyrighted music.
- **Must be demoable by judges themselves** — say the live URL out loud and put it in the description.

> Re-check the exact wording in the Devpost rules before submitting. If it caps
> at 2:00, cut Scene 6 (Engineering Memory) — everything else still tells the story.

---

## Before you hit record (5-minute setup — do all of it)

1. **Tab A** — open `https://147-224-166-107.nip.io/demo`. Click **Reset demo** so it's at the start (release READY, not yet deployed).
2. **Tab B** — sign in to `https://147-224-166-107.nip.io` and land on **Deployments** (so real Flowra deploys + CI runs are loaded).
3. **Tab C** — open the proof: `https://github.com/m-faizananwar/Flowra/pull/2`.
4. **Tab D** — the authenticated **Engineering memory** page.
5. Browser **full-screen**, notifications off, 1440-wide window, zoom 100%.
6. Do **one dry run** of the sandbox loop first (Deploy → Recover) so you know the timing. Then Reset demo again.

> Why not run real-repo ProofPatch live? A full run clones, installs, builds,
> repairs and rebuilds — several minutes, and Codex is non-deterministic. Too
> slow and too risky on camera. You **show the finished PR (#2)** instead — it's
> the same proof, already banked.

---

## The script — 6 scenes, ~3:00

### Scene 1 — The hook (0:00–0:18) · Tab A, `/demo`

**SAY:**
> "This is Atlas — the AI operating system for software delivery. A judge opens
> this URL, no account, and sees the entire loop. The telemetry here is
> synthetic and labelled as such — but the AI reasoning and the test that proves
> the fix are real."

**SHOW:** the control room at rest. Slowly move the cursor across the top stepper
(Deploy → Incident → Investigate → TimeShift → ProofPatch → Recover → Postmortem).

**ON-SCREEN:** "Evaluation sandbox" banner · "VERIFIED REPLAY" badge · active
release **v2.8.0 · Checkout cache migration** · **Deploy release** button.

---

### Scene 2 — Deploy & break (0:18–0:45) · Tab A

**SAY:**
> "I ship the release. Atlas is now supervising it — senses online, hands
> approval-locked. Within seconds the service degrades: latency climbs, checkout
> errors rise, and Atlas opens an incident on its own."

**SHOW:** click **Deploy release**. Let it run. Point at the metric tiles as they
change and at the **System body** panel.

**ON-SCREEN:** stepper advances Deploy → Incident · **Request latency** and
**Checkout errors** rise out of SLO · Atlas voice line appears · the incident
registers in the **Flight recorder** timeline.

---

### Scene 3 — Investigate (0:45–1:15) · Tab A

**SAY:**
> "The Production Investigator — this is live GPT-5.6 — reconstructs the causal
> timeline from evidence. It doesn't guess: every claim is tied to a signal. The
> root cause: the cache_v2 flag went to 100% before the cache had warmed, so
> reads fell through to the database."

**SHOW:** scroll to the **Production investigator** panel and the timeline.
Hover the evidence-linked findings.

**ON-SCREEN:** investigator findings with an **Atlas confidence** figure · the
causal timeline · "evidence-grounded" label.

---

### Scene 4 — TimeShift + the proof gate (1:15–1:45) · Tab A

**SAY:**
> "TimeShift asks the counterfactual — what if that flag had never been enabled.
> Then the part nothing else does: ProofPatch. Codex writes a fix against an
> incident-specific regression test that must **fail before the patch and pass
> after**. Recovery stays structurally locked until that red-to-green proof
> exists — you can see it flip to ready."

**SHOW:** let it advance through **TimeShift** and **ProofPatch**. Point at the
proof going from failing to passing, and the recovery control unlocking.

**ON-SCREEN:** counterfactual result · **patch.ready** with the red→green proof ·
recovery becomes available only now.

---

### Scene 5 — Recover, then the REAL payoff (1:45–2:30) · Tab A → Tab C

**SAY (still on Tab A):**
> "I approve the patched redeploy — the one human gate — and the service returns
> to healthy. A postmortem is written from the evidence."

**SHOW:** approve recovery. Show **RECOVERED**.

**SAY (switch to Tab C — PR #2):**
> "And this isn't only a sandbox. I pointed Atlas at my own production app.
> It cloned the repository, reproduced a real build failure in an isolated
> container, let Codex repair only the source, re-ran the identical build until
> it passed — and opened this pull request, gated on that proof. This is a real
> PR on a real repo."

**SHOW:** Tab C — the open **Flowra PR #2**. Scroll the description ("gated on an
executed red → green proof") and the diff.

**ON-SCREEN:** RECOVERED state on Tab A · a genuine GitHub pull request on Tab C.

---

### Scene 6 — Engineering Memory (2:30–2:52) · Tab D

**SAY:**
> "Everything Atlas sees becomes memory you can talk to. I ask it about my
> repository's history and a grounded agent answers from real commits, pull
> requests and incidents — with a citation behind every claim — and shows it as
> a graph."

**SHOW:** Tab D — type a question in the Engineering memory chat (e.g. *"How is
this project deployed, and was there any CI work?"*), let it answer with the
citation chips, then flip to the **Graph** tab.

**ON-SCREEN:** a cited answer (SHA / PR / file chips) · the engineering graph
(commits, PRs, incidents).

---

### Scene 7 — Close (2:52–3:00)

**SAY:**
> "The engineer supervised. They didn't debug. Atlas — release to recovery, with
> a proof gate between the fix and the ship. Try it yourself at the link below."

**SHOW:** back to Tab A control room, or a clean title card.

**ON-SCREEN:** the live URL — `147-224-166-107.nip.io/demo`.

---

## If something hiccups (fallbacks)

- **Sandbox loop stalls** → click **Reset demo** and re-Deploy; it's deterministic and recovers.
- **Auth/login flaky** → skip Tab B; Scenes 5 (PR #2) and 6 need only the PR tab and the memory tab which you preloaded.
- **Memory chat slow** → it makes a real model call; wait it out, or pre-ask the question during setup so the answer is already on screen.
- **Never** narrate a step you can't see happen. If the screen didn't change, pause and redo — don't talk over a frozen UI.

## One-line description to paste under the video

> Atlas closes the loop from deploy to recovery with live GPT-5.6 and real Codex,
> and proves every fix red-to-green on your actual code before it ships. Live,
> no account: https://147-224-166-107.nip.io/demo
