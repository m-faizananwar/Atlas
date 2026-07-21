# Atlas — Submission Kit

Everything needed to submit, written against what is actually live and verified.
Live sandbox (no login): **https://147-224-166-107.nip.io/demo**
Proof it repairs real code: **https://github.com/m-faizananwar/Flowra/pull/2**

---

## 1. Devpost description (paste this)

**Atlas — the AI operating system for software delivery.**

Atlas closes the loop from release to recovery: it reads a deployment's risk,
records what shipped, investigates an incident against real evidence, explores a
counterfactual, and — the part nothing else does — **proves a fix on your real
code before you ship it.** The engineer supervises. They don't debug.

**What's real, not a mockup:**

- **ProofPatch** clones your connected repository into a disposable container,
  runs your build/test, requires it to *fail first*, lets Codex repair only the
  source, re-runs the identical command, and opens a pull request **only after
  a genuine red-to-green proof.** It handles npm, pnpm and yarn monorepos. We
  ran it on our own production app, [Flowra](https://github.com/m-faizananwar/Flowra),
  and it opened a real, proven PR: [#2](https://github.com/m-faizananwar/Flowra/pull/2).
- **Live GPT-5.6 investigation** with evidence tools; every causal claim is
  grounded in a typed event or artifact.
- **Flight Recorder** ingests real GitHub deployments, releases, tags, branches,
  pull requests and CI (Actions) runs — not seeded data.
- **Engineering Memory** you talk to: ask a question and a grounded agent answers
  from your repository's real commits, PRs, files and recorded incidents using
  semantic (embedding) retrieval, and shows it as a graph — every claim cited.

**What's deterministic and labelled as such:** the sandbox incident telemetry,
TimeShift counterfactual, and recovery in `/demo`. We do not fake production
telemetry — that's the honest boundary, and the proof gate is what makes the one
thing we ask to be trusted actually checkable.

**Judge it in 60 seconds, no account:** open the live sandbox, click Deploy, and
watch it investigate → prove a fix red-to-green → recover, with real Codex.

Built with Codex and GPT-5.6. Developer Tools track.

---

## 2. Three-minute demo script (read this while recording)

**[0:00–0:20] The hook — the sandbox, zero setup.**
> "This is Atlas. A judge opens this URL, no account, and sees the whole loop.
> I click Deploy on a release." — click **Deploy release** on `/demo`.
> "Atlas is watching v2.8.0. Telemetry here is synthetic and labelled — the AI
> reasoning and the test run are real."

**[0:20–1:00] Incident → investigation (live AI).**
> Let it detect the incident. "Latency and errors spike. The Production
> Investigator — live GPT-5.6 — reconstructs the causal timeline from evidence:
> the cache_v2 flag went to 100% before the cache warmed." Point at the
> evidence-linked findings and the Atlas voice.

**[1:00–1:30] TimeShift + the proof gate.**
> "TimeShift asks the counterfactual — what if the flag had never been enabled.
> Then ProofPatch: Codex writes a fix against an incident-specific regression
> test that **fails before and passes after.** Recovery stays locked until that
> proof exists." Show `patch.ready` and the locked recovery.

**[1:30–2:00] Recover.**
> "I approve the patched redeploy — the one human gate — and the service returns
> to healthy. A postmortem is written from the evidence." Approve, show
> RECOVERED.

**[2:00–2:50] The real payoff — ProofPatch on a real repo.**
> Switch to the authenticated app, Repositories → ProofPatch. "This isn't the
> sandbox. Atlas clones my actual production app, Flowra, reproduces a real build
> failure in an isolated container, Codex repairs it, the build passes, and it
> opens a pull request — gated on that proof." Show the streamed steps and open
> [PR #2](https://github.com/m-faizananwar/Flowra/pull/2).

**[2:50–3:00] Close.**
> "The engineer supervised. They didn't debug. Atlas — release to recovery, with
> a proof gate between the fix and the ship."

---

## 3. Screenshots to capture (you have most from this session)

1. `/demo` control room mid-incident (metrics, Atlas voice, timeline)
2. `patch.ready` / red→green proof in the sandbox
3. Deployments page — real Flowra deployments + the failed one + CI runs
4. Incidents — the recorded deploy-failure incident
5. Engineering Memory — the chat answering with citations, and the graph
6. ProofPatch streamed steps on Flowra + **PR #2**

---

## 4. Checklist before you hit submit

- [ ] Video recorded and uploaded (script above)
- [ ] Screenshots attached
- [ ] `/feedback` Codex session ID obtained (only you can — your Codex session)
- [ ] Devpost description pasted (section 1)
- [ ] Live URL in the submission: `https://147-224-166-107.nip.io/demo`
- [ ] Repo link + PR #2 as proof of real-repo repair
- [ ] **Rotate the three exposed secrets** (see below) — do this before/at submit
- [ ] Track: **Developer Tools**

## 5. Secrets to rotate (exposed in chat earlier — non-negotiable)

- OpenAI API key
- GitHub App client secret
- Supabase service-role key

Rotate each at its provider, then update `~/atlas/.env.local` on the VPS and
`~/Documents/Atlas/.env.local` locally, and `sudo systemctl restart atlas`.
