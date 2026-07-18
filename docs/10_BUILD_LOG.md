# Atlas — Build Log

*Updated daily. This document is submission-critical: it becomes the README's "How Codex was used / How GPT-5.6 was used" sections and the Devpost description. Log honestly — judges review the `/feedback` Codex session against claims.*

Format per day: **Built** (what shipped) · **Codex** (what Codex generated/refactored/tested) · **GPT-5.6** (what the model designed/reasoned in-product) · **Human decisions** (architecture, prompts, product calls).

---

## Day 0 — Sat Jul 18 (setup & strategy)

**Built**
- Repository structure, full documentation suite (`docs/00–14`), static UI prototype (`/prototype`).
- Competitive research across 22 products (AI SRE startups, observability incumbents, incident platforms, delivery platforms, hyperscaler agents) → [COMPETITIVE-LANDSCAPE.md](COMPETITIVE-LANDSCAPE.md).
- Architecture research: OpenAI Agents SDK (TS) + `@openai/codex-sdk` + Next.js SSE design → [04_TECHNICAL_DESIGN.md](04_TECHNICAL_DESIGN.md).

**Codex**
- _(pending — primary Codex session starts Day 1; record session start time here)_

**GPT-5.6**
- _(pending — first in-product calls Day 2)_

**Human decisions**
- Track: Developer Tools. Product: the closed loop (deploy → risk → investigate → verified fix → recover → postmortem) with TimeShift counterfactual as signature feature.
- Honesty split: real AI reasoning over deterministic fixture world; synthetic telemetry labeled.
- Stack: single Next.js 15 process, TypeScript, Agents SDK, Codex SDK, SSE, shadcn/ui, SQLite/in-memory.
- Record/replay is a day-1 feature, not an afterthought.

---

## Day 1 — Sun Jul 19 (foundation)

**Built** · **Codex** · **GPT-5.6** · **Human decisions**
- _(fill in)_

## Day 2 — Mon Jul 20 (investigation core)

- _(fill in — record first insurance run tonight)_

## Day 3 — Tue Jul 21 AM (patch loop + polish)

- _(fill in)_

## Submission day — Tue Jul 21 PT

- `/feedback` session ID: _(paste here AND in Devpost form)_
- Video URL: _(paste)_
- Final commit: _(sha)_
