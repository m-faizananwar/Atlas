# Atlas → Depot merge map

Porting checklist for the Depot session. For each Atlas capability: entry files,
env vars, whether it needs Docker, and how deeply it is tied to Supabase auth.

**Auth summary up front:** no Atlas *agent* imports Supabase. Auth lives only at the
API-route boundary via `requireWorkspaceData()` (`lib/workspace.ts`). Every agent is a
plain function taking `{ runId, installationId, fullName, ... }`. To port, lift the agent
and swap the route wrapper for Depot's own auth. Engineering Memory is the one exception.

---

## 0. Shared foundation — port this FIRST, everything depends on it

| File | Purpose | Notes |
|---|---|---|
| `lib/bus.ts` | In-process run bus. Per-run event log, 2h TTL, 100-run cap, replays history on every (re)subscribe | The backbone of all progress streaming. Map to Depot's existing SSE or port as-is |
| `app/api/stream/route.ts` | SSE endpoint. `history(runId)` replay **then** subscribe | 23 lines. The replay-on-connect is what makes runs survive reconnects |
| `lib/events.ts` | `EventKind` string union + payload types | Additive; merge Depot's kinds in |
| `lib/agents/model-provider.ts` | `withReasoningFallback()` — OpenAI → Gemini failover | Depot already has a Gemini provider; reconcile these two |
| `lib/github/app.ts` + `lib/github/config.ts` | GitHub App: JWT → installation token, repo tree/file reads, PR creation | Depot already has `GITHUB_APP_*` in `.env` — likely a direct reuse |
| `lib/runtime.ts` | Mode flags (`ATLAS_MODE`, `repoProofPatchEnabled()`) | Trivial |

---

## 1. Infrastructure Architect ← START HERE (highest overlap with Depot)

This is the same problem Depot already solves, so it is the cleanest graft.

- **Agent:** `lib/agents/infra-architect.ts` (231 lines)
- **Schema:** `lib/agents/schemas-infra.ts` (65)
- **Policy engine:** `lib/infra-policy.ts` → `checkInfraPolicy()`
- **Route:** `app/api/repo/infra/route.ts`
- **UI:** `components/workspace/repo-infra.tsx`

**Env:** `OPENAI_API_KEY` *or* `GEMINI_API_KEY`, `OPENAI_MODEL_REASONING`, `ATLAS_TERRAFORM_IMAGE` (default `hashicorp/terraform:1.9`), optional `DOCKER_HOST`

**Docker: YES.** Runs `terraform validate` in a throwaway container with **no credentials mounted and no backend**. Note: **network stays ON** here (unlike ProofPatch) because `terraform init` must fetch the provider plugin from the registry.

**Supabase: route-level only.** The agent is auth-free.

**The part worth keeping:** it **never runs `terraform apply`** — not behind a flag. It stops at a reviewed plan, because replace-vs-update depends on state it cannot see. It policy-checks four classes that pass `terraform validate` but still cause damage: **data loss** (replaced stateful resources), **public exposure**, **uncapped spend**, **over-privileged IAM**. That maps directly onto Depot's plan/apply gate.

---

## 2. Release Commander (codebase analysis) — easiest port, no Docker

- **Agent:** `lib/agents/analyzer.ts` (163 lines)
- **Schema:** `lib/agents/schemas-analysis.ts` (68) — `Finding`: title, severity, file, line, evidence, failureMode, productionSymptom, suggestedFix, category, blastRadius
- **Route:** `app/api/repo/analyze/route.ts`
- **UI:** `components/workspace/repo-analysis.tsx`

**Env:** `OPENAI_API_KEY`, `OPENAI_MODEL_REASONING`, `GEMINI_API_KEY` (fallback), GitHub App vars

**Docker: NO.** Reads via the GitHub Contents API only — runs anywhere, including a hosted box with no runner.

**Supabase: route-level only.**

**Guardrail to preserve:** findings citing a file the agent never actually read are **discarded** before display. That anti-fabrication rule is the whole credibility of the feature.

---

## 3. Engineering Memory — most Supabase-coupled

- **Agent:** `lib/agents/memory-chat.ts` (301 lines) + `lib/agents/embeddings.ts`
- **Routes:** `app/api/memory/chat`, `memory/graph`, `memory/notes`
- **UI:** `memory-chat.tsx`, `memory-graph.tsx`, `memory-notes.tsx`, `memory-workbench.tsx`

**Env:** `OPENAI_API_KEY`, `OPENAI_EMBED_MODEL`, `GEMINI_EMBED_MODEL`, GitHub App vars

**Docker: NO.**

**Supabase: DEEP — this is the hard one.** It reads/writes workspace state through `lib/workspace-records.ts` (incidents + repairs) and `lib/workspace-notes.ts` (uploaded team chats). Porting means re-pointing both at Depot's own datastore. Budget real time or defer this slice.

**Recent hardening worth keeping:** the GitHub calls share a re-mintable token — on a 401 it mints a fresh token once and retries, so a token expiring mid-run or an app restart self-heals instead of dead-ending.

---

## 4. ProofPatch — heaviest, port last

- **Engine:** `lib/repo-proofpatch.ts` (**1148 lines**) — `proofPatchRepository()` and `proveFinding()`
- **Support:** `lib/stacks.ts` (per-language images + `isTestPath`), `lib/agents/env-freeze.ts` (manifest hashing), `env-setup.ts` (Codex-planned setup), `gemini-repair.ts` (fallback), `pr-reviewer.ts` + `schemas-review.ts` (adversarial reviewer)
- **Routes:** `app/api/repo/proofpatch`, `app/api/repo/prove-finding`, `app/api/repo/inspect`
- **UI:** `components/workspace/repo-proofpatch.tsx`

**Env:** `CODEX_API_KEY` or `OPENAI_API_KEY`, `ATLAS_CODEX_SANDBOX`, `ATLAS_REPO_PROOFPATCH_ENABLED`, `GEMINI_API_KEY`, GitHub App vars

**Docker: HARD REQUIREMENT.** Untrusted repo code runs with `--cap-drop ALL`, `--network none`, `no-new-privileges`, 2 CPU / 3 GB / 512 pid caps, container destroyed after. **On the VPS this contends with Atlas for both cores** (see hosting plan).

**Supabase:** route-level + `recordRunOutcome()` writes incidents/memories.

**The invariants that must survive the port** (drop these and the feature is theatre):
1. Environment is **frozen** (every manifest/lockfile/CI file hashed) before any repair.
2. The test must **genuinely fail first**, or there is nothing to prove.
3. The repair may touch **source only** — a patch touching a test file is refused.
4. The same command must then pass. Ready ⟺ `failed_before ∧ passed_after`.

---

## Recommended porting order
**Shared foundation → Infra Architect → Release Commander → Engineering Memory → ProofPatch.**

For a one-night demo, slices 0 + 1 give a real, defensible feature. ProofPatch needs Docker headroom the box does not comfortably have tonight.
