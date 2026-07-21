import { z } from "zod";

/**
 * Verdict on an Atlas-proposed fix, before it is allowed to become a pull
 * request.
 *
 * The fix already cleared the mechanical proof gate — a derived test failed on
 * the original code and passes after the change. That proves the change makes
 * the test pass; it does NOT prove the test captures the *predicted* risk, or
 * that the fix addresses the cause rather than gaming the assertion. Atlas
 * authored both the test and the fix, so a machine that green-lights its own
 * work needs an independent adversarial pass. This is that pass: it reasons
 * only over already-verified artifacts (the finding, the derived test, the
 * diff, and the real red/green output), so it has no way to invent evidence.
 */

export const ReviewVerdict = z.enum(["approve", "request-changes", "reject"]);

export const ProofReview = z.object({
  verdict: ReviewVerdict,
  /** 0–100 confidence in the verdict. */
  confidence: z.number().int().min(0).max(100),
  /** Does the derived test actually exercise the finding's stated failure mode? */
  testTargetsFinding: z.boolean(),
  /** Is the fix scoped to the cause — not a broad rewrite, not a test hack? */
  fixIsScoped: z.boolean(),
  /** One paragraph, written for the PR body. */
  summary: z.string().min(20).max(600),
  /** Specific problems, shown under the reviewer verdict. */
  concerns: z.array(z.string().max(300)).max(6),
  /** Concrete things a human should check before merging. */
  humanShouldVerify: z.array(z.string().max(200)).max(5),
});

export type ProofReview = z.infer<typeof ProofReview>;
