# Atlas - Submission Checklist (Devpost, OpenAI Build Week)

**Deadline: Tuesday, July 21 2026, 5:00 PM PT (Jul 22, 5:00 AM GMT+5).** Submit hours early - Devpost slows near deadlines.

**Track: Developer Tools.**

## Hard requirements (from Devpost - each can disqualify)

- [ ] **Working project** built with Codex using GPT-5.6.
- [ ] **Category selected:** Developer Tools.
- [ ] **Project description** (English): what we created and how it works - problem, solution, architecture, impact.
- [ ] **Demo video:** public YouTube, **under 3 minutes**, shows the project working, **audio explicitly covers how we used Codex AND GPT-5.6**.
- [ ] **Repository URL** for judging and testing: public with license, OR private shared with `testing@devpost.com` and `build-week-event@openai.com`.
- [ ] **README** with setup instructions, sample data, and clear guidance for running the project.
- [ ] README highlights **where Codex accelerated the workflow, where key decisions were made, and how GPT-5.6 and Codex were used**.
- [ ] **`/feedback` Codex Session ID** from the session where the majority of core functionality was built - entered in the submission form. ⚠️ Do most of the build in ONE long-running Codex session so this ID is representative.
- [ ] Developer-tool extras: installation instructions, supported platforms, and a way for judges to test **without rebuilding** - our answer: `ATLAS_MODE=replay` needs no API key; document it prominently.
- [ ] Hosted demo URL tested from a clean browser; each new tab/session receives an isolated run.

## Quality items

- [ ] ≥8 screenshots (16:10): healthy control room, risk card, incident state, streaming investigation, causal timeline, TimeShift branch, patch + green sandbox, recovered dashboard, postmortem.
- [ ] Architecture diagram image (export from docs).
- [ ] MIT license file.
- [ ] Demo reproducibility: `npm run demo:reset` documented; 10/10 clean replay runs verified.
- [ ] Hosted checkout target produces measured synthetic traffic; UI does not imply it is an enterprise production system.
- [ ] Supabase persistence is optional; hosted outage test proves the complete flow continues in memory.
- [ ] Secret scan passes; no database passwords, service-role keys, OpenAI keys, or GitHub tokens in Git history, screenshots, logs, or video.
- [ ] No unlicensed music/trademarks/private data/copied proprietary assets in video or repo.
- [ ] Rules & Devpost page re-checked immediately before submitting (they can change).

## Verified automatically on 2026-07-19

- [x] MIT license is committed.
- [x] README documents the no-key replay path and real-versus-seeded boundary.
- [x] Lint, unit/contract tests, TypeScript, and production build pass.
- [x] Ten consecutive HTTP/SSE replay runs completed with evidence validation, real red-to-green proof, approval gating, recovery, and postmortem.
- [x] Dependency audit reports zero known vulnerabilities.
- [x] Strict no-fallback live run completed: GPT-5.6 investigation + Codex repair, 39 streamed events in 65.3 seconds.
- [x] Production Docker image is healthy, contains no configured server secret, and passes the complete replay journey in an isolated container.
- [x] Private workspace boundary passed local account tests: signup, authenticated navigation, sign-out, and direct-route redirect.

External/operator-owned requirements above remain unchecked until their URLs, credentials, media, or submission confirmations exist.

## Submission-day timeline (Jul 21)

| Time (PT) | Task |
|---|---|
| Morning | Freeze features. Record final video takes. |
| 12:00 | Video edited + uploaded to YouTube (public), captions checked |
| 13:00 | README final pass; screenshots exported; repo public (or shared with judge emails) |
| 14:00 | Run `/feedback` in the main Codex session → save session ID |
| 14:30 | Fill Devpost form: description, category, video URL, repo URL, session ID, screenshots |
| 15:00 | **Submit.** Verify submission shows as received |
| 15:30–17:00 | Buffer for Devpost failures / re-uploads |

## Submission description skeleton

```
Inspiration → engineers lose hours reconstructing what the machines already witnessed
What it does → the closed loop: deploy → risk → detect → investigate → verified fix → recover → postmortem
How we built it → Next.js + OpenAI Agents SDK (GPT-5.6) + Codex SDK embedded in-product; deterministic scenario engine; record/replay
How Codex was used → built the app (session ID) + generates the verified patch inside the product
How GPT-5.6 was used → live evidence-linked causal investigation through five controlled read-only tools and a Zod-validated result
How deterministic stages work → seeded risk, TimeShift, and postmortem consume the same validated event record; they are not presented as live model output
Challenges → honest simulation, demo determinism, streaming UX
What's next → real integrations (GitHub App, Datadog), learned risk models
```
