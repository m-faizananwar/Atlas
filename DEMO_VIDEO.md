# Atlas — Demo Video Script

A record-ready, scene-by-scene script. **Read the SAY lines aloud, do the SHOW
actions, and ON-SCREEN tells you it worked.** Every step points at a UI element
that is live right now.

There are two cuts:

- **The judge cut (~3:00)** — tight, deterministic, every beat reliable. This is
  what you submit. Start here.
- **The show-off tour (~5–6:00)** — the full real-repo suite for a longer
  YouTube version, a pitch, or B-roll. This is where you "go crazy."

Live URL to say out loud and paste in the description: **https://147-224-166-107.nip.io/demo**

---

## Video requirements (confirm on the Devpost / OpenAI Build Week page)

- **Length:** ≤ 3 minutes for the judge cut. Judges stop watching at 3:00.
- **Content:** the project *functioning*, not slides.
- **Upload:** YouTube or Vimeo, **public or unlisted**, link on Devpost.
- **Audio:** clear English narration, no copyrighted music.
- **Judge-runnable:** say the live URL out loud and put it in the description.

> If the cap is 2:00, drop Scene 6; the story still lands.

---

## Before you hit record (do all of it)

1. **Tab A** — `https://147-224-166-107.nip.io/demo`. Click **Reset demo** (release READY, not yet deployed).
2. **Tab B** — signed in, on **Repositories** with **m-faizananwar/Flowra** selected (so Release Commander, Infrastructure Architect and ProofPatch are one scroll away).
3. **Tab C** — the banked proof: `https://github.com/m-faizananwar/Flowra/pull/2`.
4. **Tab D** — the authenticated **Engineering memory** page.
5. Browser **full-screen**, notifications off, ~1440 wide, zoom 100%.
6. Do **one dry run** of the sandbox loop (Deploy → Recover) to learn the timing, then Reset again.

> **Why show a banked PR instead of running ProofPatch live?** A real run clones,
> installs, builds, repairs and rebuilds — several minutes, and Codex is
> non-deterministic. Too slow and too risky on camera. PR #2 is the *same proof*,
> already earned. Show it.

---

# THE JUDGE CUT (~3:00) — 6 scenes

### Scene 1 — The hook (0:00–0:18) · Tab A

**SAY:**
> "This is Atlas — the AI operating system for software delivery. No account,
> one URL, and you see the whole loop. The telemetry here is synthetic and
> labelled as such — but the AI reasoning, and the test that proves the fix, are
> real."

**SHOW:** the control room at rest. Sweep the cursor across the stepper
(Deploy → Incident → Investigate → TimeShift → ProofPatch → Recover → Postmortem).

**ON-SCREEN:** "Evaluation sandbox" banner · "VERIFIED REPLAY" badge · **v2.8.0 · Checkout cache migration** · **Deploy release**.

---

### Scene 2 — Deploy & break (0:18–0:45) · Tab A

**SAY:**
> "I ship the release. Atlas is now supervising it — senses online, hands
> approval-locked. Within seconds the service degrades: latency climbs, checkout
> errors rise, and Atlas opens an incident on its own."

**SHOW:** click **Deploy release**. Point at the metric tiles moving and the
**System body** panel.

**ON-SCREEN:** stepper Deploy → Incident · latency + errors out of SLO · Atlas voice line · the incident in the **Flight recorder**.

---

### Scene 3 — Investigate (0:45–1:15) · Tab A

**SAY:**
> "The Production Investigator — live GPT-5.6 — reconstructs the causal timeline
> from evidence. It doesn't guess: every claim is tied to a signal, labelled
> observed, inferred, or uncertain. Root cause — the cache_v2 flag hit 100%
> before the cache warmed, so reads fell through to the database."

**SHOW:** scroll to the **Production investigator** panel; hover the evidence-linked findings.

**ON-SCREEN:** findings with an **Atlas confidence** figure · the causal timeline · "evidence-grounded".

---

### Scene 4 — TimeShift + the proof gate (1:15–1:45) · Tab A

**SAY:**
> "TimeShift asks the counterfactual — what if that flag had never been enabled.
> Then the part nothing else does: ProofPatch. Codex writes a fix against an
> incident-specific test that must **fail before the patch and pass after**.
> Recovery stays structurally locked until that red-to-green proof exists.
> Watch it flip to ready."

**SHOW:** let it advance through **TimeShift** and **ProofPatch**. Point at the proof going red → green and recovery unlocking.

**ON-SCREEN:** counterfactual result · **patch.ready** with the red→green proof · recovery becomes available *only now*.

---

### Scene 5 — Recover, then the REAL payoff (1:45–2:30) · Tab A → Tab C

**SAY (Tab A):**
> "I approve the patched redeploy — the one human gate — and the service returns
> to healthy. The postmortem writes itself from the evidence."

**SHOW:** approve recovery → **RECOVERED**.

**SAY (switch to Tab C — PR #2):**
> "And this is not a toy. I pointed Atlas at my own production app. It cloned the
> repo, reproduced a real build failure in an isolated container, let Codex
> repair only the source, re-ran the identical build until it passed — and opened
> this pull request, gated on that proof. A real PR, on a real repo, that a
> failing test now passes."

**SHOW:** the open **Flowra PR #2** — scroll the description ("gated on an executed red → green proof") and the diff.

**ON-SCREEN:** RECOVERED on Tab A · a genuine GitHub PR on Tab C.

---

### Scene 6 — Memory you can talk to (2:30–2:52) · Tab D

**SAY:**
> "Everything Atlas sees becomes memory you can talk to — grounded in real
> commits, pull requests and incidents, with a citation behind every claim. You
> can even feed it the Slack threads behind a change, so it answers *why*, not
> just what."

**SHOW:** Tab D — ask *"What changed recently, and who changed it?"*; let it answer with citation chips; flip to **Graph**.

**ON-SCREEN:** a cited answer (SHA / PR / file chips) · the engineering graph.

---

### Scene 7 — Close (2:52–3:00)

**SAY:**
> "The engineer supervised. They didn't debug. Atlas — release to recovery, with
> a proof gate between the fix and the ship. Try it yourself at the link below."

**ON-SCREEN:** the live URL — `147-224-166-107.nip.io/demo`.

---

# THE SHOW-OFF TOUR (~5–6:00) — the real-repo suite

Use this for a longer cut or a live pitch. Everything here runs on your **real
Flowra repository** from Tab B (Repositories). Do the judge cut's Scenes 1–5
first, then continue.

> **One honesty note that is a strength, not a weakness:** these tools refuse to
> fake. When Atlas cannot prove something, it says "unproven — needs a human"
> instead of shipping a guess. Narrate that out loud; it is the whole thesis.

### Act 2A — Release Commander: find the failure before production does

**SAY:**
> "ProofPatch waits for something to break. Release Commander finds the break
> that hasn't happened yet. It reads the codebase and reports where it will fail
> first — the code quoted, the mechanism, and the exact alert you'd see."

**SHOW:** Repositories → **Analyze codebase**. Let the findings stream in; expand one — show the quoted code, the failure mechanism, and "what you'd see in production."

**ON-SCREEN:** a risk score · findings with `file:line`, evidence, and a production symptom.

**SAY (then the new part):**
> "Now the part that closes the loop: Atlas can *prove* a finding into a fix.
> It derives a test that fails on the current code, lets Codex repair the source,
> confirms the same test now passes, has a second AI reviewer check the proof
> actually means something — and only then opens a **draft** pull request. If it
> can't reproduce the risk, it tells me, and opens nothing."

**SHOW:** on a finding, click **Prove & propose fix** (or **Prove all findings**).
Narrate the stages as they stream: *deriving test → reproduced → repairing →
green → reviewing → draft PR*. Open the resulting **draft PR** and scroll its
body — the evidence, the red→green proof, the reviewer verdict, the human
checklist.

**ON-SCREEN:** either a **draft PR** with the full proof template, **or** a clean
"unproven — needs a human" state (no PR).

> **Before you record this act, run it once in setup.** If it produces a draft
> PR, feature it — it's the strongest new moment. If it comes back "unproven"
> for your findings, don't force it: show the *analysis* (which always works) and
> say "and when a risk is reproducible, Atlas proves it into a draft PR exactly
> like ProofPatch — here's one it already made" and cut to a banked PR. Never
> narrate a PR that isn't on screen.

### Act 2B — ProofPatch: the proof, banked

**SAY:**
> "This is the same engine on demand. Point it at a repo, and it will only ever
> hand you a patch that a failing test now passes — in an isolated container it
> destroys afterward. Here's a real one it opened."

**SHOW:** Tab C — **Flowra PR #2** (and #3 if you want to show it did this more
than once). Scroll the red→green proof in the description.

**ON-SCREEN:** a genuine, proof-gated GitHub pull request.

### Act 2C — Infrastructure Architect: deployment as a reviewed plan

**SAY:**
> "The same contract, applied to deployment. Atlas reads the repo, infers the
> infrastructure, writes real Terraform, and validates it in a container with no
> cloud credentials — then checks it for data loss, over-exposure, spend, and
> privilege. And it **stops there.** It never applies and never opens a PR,
> because whether an apply *updates* or *replaces* your database depends on state
> Atlas can't see. So it hands you a reviewed plan you own."

**SHOW:** scroll the **Infrastructure Architect** panel — the architecture map
(Internet → Edge → Compute → Data), the resource cards, the red **"Would destroy
data if replaced"** callout, and the **NEVER APPLIED** badge. Expand **Show
Terraform**.

**ON-SCREEN:** the architecture, the stateful-resource warnings, "NEVER APPLIED",
215 lines of real HCL.

> If it reads "terraform validate failed / not ready," lean in: "notice it ran
> validate, validate failed, so Atlas refuses to call it ready — same rule as
> everything else." That's on-thesis. Or re-run **Propose infrastructure** for a
> clean pass.

### Act 2D — Engineering Memory: ask it anything

Same as Scene 6, but linger: show the **Team chats** tab, paste a short Slack
thread, then ask a question whose answer only that thread contains — proving it
answers the *why* behind a change, not just the diff.

---

## If something hiccups (fallbacks)

- **Sandbox loop stalls** → **Reset demo** and re-Deploy; it's deterministic.
- **Auth/login flaky** → the judge cut needs only Tab A + the PR tab (Tab C). Skip the authed tabs.
- **Prove & propose fix returns "unproven"** → that's a real, honest outcome, not a bug. Show the analysis and cut to a banked PR (Tab C). Do **not** wait on a spinner.
- **Infrastructure validate fails** → narrate the honesty angle, or re-propose.
- **Memory chat slow** → real model call; pre-ask it during setup so the answer is already on screen.
- **Never** narrate a step you can't see happen. If the screen didn't change, pause and redo.

## One-line description to paste under the video

> Atlas closes the loop from deploy to recovery with live GPT-5.6 and real Codex,
> finds the failure before it happens, and proves every fix red-to-green on your
> actual code before it ships — real pull requests, real test execution. Live, no
> account: https://147-224-166-107.nip.io/demo
