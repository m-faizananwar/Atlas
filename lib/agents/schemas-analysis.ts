import { z } from "zod";

/**
 * Pre-incident codebase analysis — Release Commander.
 *
 * ProofPatch is reactive: something already failed. This is the other half of
 * the original product thesis — find the fragility *before* production does,
 * and say what it will look like when it breaks.
 *
 * The output contract is deliberately strict. A finding that cannot name the
 * file, the failure mode, and the production symptom is not actionable, it is
 * a code-review opinion — and the market is full of those.
 */

export const Severity = z.enum(["critical", "high", "medium", "low"]);

export const Finding = z.object({
  /** Short, specific. "Unbounded retry loop in payment webhook", not "improve error handling". */
  title: z.string().min(8).max(120),
  severity: Severity,
  /** Repository-relative path. Must be a file that was actually read. */
  file: z.string().min(1),
  /** 1-indexed line where the risk lives, when identifiable. */
  line: z.number().int().positive().nullable(),
  /** The fragile construct, quoted from the file so the claim is checkable. */
  evidence: z.string().min(1).max(600),
  /** What goes wrong, mechanically. */
  failureMode: z.string().min(10).max(500),
  /**
   * What an on-call engineer would actually observe. This is the field that
   * separates a real finding from a lint rule.
   */
  productionSymptom: z.string().min(10).max(400),
  /** The concrete change. Not "add error handling" — what to add, where. */
  suggestedFix: z.string().min(10).max(700),
  category: z.enum([
    "unhandled-error",
    "missing-timeout",
    "unbounded-retry",
    "resource-leak",
    "race-condition",
    "silent-failure",
    "unvalidated-input",
    "cache-invalidation",
    "n-plus-one",
    "missing-fallback",
    "config-fragility",
    "other",
  ]),
  /** Rough blast radius if it fires. */
  blastRadius: z.enum(["single-request", "single-user", "endpoint", "service", "cascading"]),
});

export const CodebaseAnalysis = z.object({
  /** One paragraph an engineering lead could paste into a channel. */
  summary: z.string().min(20).max(900),
  /** 0–100. Higher = more likely to page someone. */
  riskScore: z.number().int().min(0).max(100),
  findings: z.array(Finding).max(12),
  /** Things that looked risky but are actually fine — shows real reasoning. */
  ruledOut: z.array(z.object({
    observation: z.string().max(240),
    why: z.string().max(300),
  })).max(6),
});

export type Finding = z.infer<typeof Finding>;
export type CodebaseAnalysis = z.infer<typeof CodebaseAnalysis>;
