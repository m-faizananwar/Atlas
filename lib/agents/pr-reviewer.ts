import "server-only";

import { Agent, run, setTracingDisabled } from "@openai/agents";
import { emit } from "@/lib/bus";
import { ProofReview } from "@/lib/agents/schemas-review";
import { withReasoningFallback } from "@/lib/agents/model-provider";
import type { Finding } from "@/lib/agents/schemas-analysis";

setTracingDisabled(process.env.OPENAI_AGENTS_ENABLE_TRACING !== "1");

const REVIEW_TIMEOUT_MS = 90_000;

/**
 * Adversarial review of an Atlas-proposed, red→green-proven fix.
 *
 * The mechanical gate already holds: a derived test failed on the original code
 * and passes after the change. But Atlas wrote both the test and the fix, so the
 * remaining risk is a test that is green for the wrong reason — it fails on an
 * import error rather than an assertion, or it asserts something unrelated to
 * the predicted failure, or the "fix" satisfies the test superficially without
 * addressing the cause. This reviewer's only job is to catch those. It has no
 * tools; it reasons over the already-verified artifacts, so it cannot invent
 * evidence, and a `reject` verdict blocks the pull request entirely.
 */
export async function reviewProofPatch(input: {
  runId: string;
  findingId: string;
  finding: Finding;
  derivedTest: { command: string; files: string[]; content: string };
  fixDiff: string;
  redOutput: string;
  greenOutput: string;
}): Promise<ProofReview> {
  const { finding, derivedTest } = input;

  const prompt = [
    "Review a proposed fix that has already passed a mechanical red→green proof.",
    "",
    "## The predicted risk (from static analysis, may be wrong)",
    `Title: ${finding.title}`,
    `Severity: ${finding.severity} · Category: ${finding.category} · Blast radius: ${finding.blastRadius}`,
    `Location: ${finding.file}${finding.line ? `:${finding.line}` : ""}`,
    `Failure mode: ${finding.failureMode}`,
    `Production symptom: ${finding.productionSymptom}`,
    "Evidence quoted from the code:",
    "```",
    finding.evidence,
    "```",
    "",
    `## The test Atlas derived to reproduce it (command: \`${derivedTest.command}\`)`,
    `Files: ${derivedTest.files.join(", ")}`,
    "```",
    derivedTest.content.slice(0, 8000),
    "```",
    "",
    "## Proof — the test genuinely failed before the fix (RED):",
    "```",
    input.redOutput.slice(0, 4000),
    "```",
    "## …and passes after the fix (GREEN):",
    "```",
    input.greenOutput.slice(0, 4000),
    "```",
    "",
    "## The fix (source only — tests were locked and could not be edited):",
    "```diff",
    input.fixDiff.slice(0, 16000),
    "```",
  ].join("\n");

  const review = await withReasoningFallback(
    async ({ model }) => {
      const reviewer = new Agent({
        name: "PR Reviewer",
        model,
        instructions: `You are a skeptical senior engineer reviewing a machine-proposed fix before it opens a pull request. Assume the author (an AI) may be fooling itself. Your bar is high.

Judge four things:
1. testTargetsFinding — does the derived test actually exercise the predicted failure mode, asserting the CORRECT behavior? A test that asserts something unrelated, or is trivially true/false, does NOT target the finding, even though it went red→green.
2. Is the RED output a genuine ASSERTION failure? An import error, syntax error, or missing-dependency crash is a false reproduction — the test failed because it could not run, not because the bug exists. Treat that as not targeting the finding.
3. fixIsScoped — is the change minimal and aimed at the mechanism in the finding, not a broad rewrite and not a hack that only satisfies the assertion (e.g. hard-coding the expected value)?
4. What must a HUMAN still verify — behavior the test does not cover, edge cases, or anything you are unsure about.

Verdict:
- reject — the proof does not actually demonstrate the finding (test mistargeted, RED-for-wrong-reason, or the fix games the test). This blocks the PR.
- request-changes — the fix is real and on-target but you have concerns a reviewer must weigh.
- approve — the test targets the finding, RED is a real assertion failure, and the fix addresses the cause with minimal scope.

Be concrete in concerns and humanShouldVerify — name the file, function, or case. Prefer reject over approve when uncertain; a wrongly-approved fix is worse than a human double-check.`,
        outputType: ProofReview,
      });
      const result = await run(reviewer, prompt, {
        maxTurns: 2,
        signal: AbortSignal.timeout(REVIEW_TIMEOUT_MS),
      });
      if (!result.finalOutput) throw new Error("Reviewer returned no structured output");
      return ProofReview.parse(result.finalOutput);
    },
    () => {
      emit(input.runId, "prove.stage", {
        findingId: input.findingId,
        stage: "reviewing",
        text: "OpenAI unavailable; reviewing with Gemini 3.1 Pro Preview",
      });
    },
  );

  emit(input.runId, "prove.review", {
    findingId: input.findingId,
    verdict: review.verdict,
    confidence: review.confidence,
    summary: review.summary,
  });
  return review;
}
