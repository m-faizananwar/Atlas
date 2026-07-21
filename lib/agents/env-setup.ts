import "server-only";

import { Codex } from "@openai/codex-sdk";
import { z } from "zod";
import { emit } from "@/lib/bus";
import { isSafeCustomCommand } from "@/lib/stacks";
import { isProviderAvailabilityError, hasGeminiKey } from "@/lib/agents/model-provider";
import { planEnvironmentWithGemini } from "@/lib/agents/gemini-repair";

/**
 * Codex-planned environment setup.
 *
 * ── Why Codex plans here but does not execute ──────────────────────────────
 * Every other phase of ProofPatch runs inside a locked-down container:
 * --cap-drop ALL, no-new-privileges, --network none, pids/cpu/memory caps,
 * destroyed afterwards. An earlier version let Codex *run* the setup itself
 * with network access and a writable working directory — but the Codex SDK
 * drives a local binary, so that executed on the Atlas host, outside every one
 * of those controls. A malicious repository could have had its install step
 * run unconfined on the server.
 *
 * So the split is: Codex reads the repository read-only and offline, and
 * returns the commands it believes are needed. Atlas then runs those commands
 * in the same container as everything else. The intelligence is preserved —
 * Codex still works out how to build an unfamiliar project — while execution
 * never leaves the sandbox.
 */

const PLAN_TIMEOUT_MS = 180_000;

const EnvironmentPlan = z.object({
  /**
   * How to install dependencies. Runs in the container with network access.
   * Null when the stack resolves during the test run (Maven, Gradle).
   */
  installCommand: z.string().max(200).nullable(),
  /** How to run the suite. Runs in the container with NO network. */
  testCommand: z.string().min(2).max(200),
  /** What in the repository led to these commands, so the choice is checkable. */
  reasoning: z.string().max(600),
});

export type EnvironmentPlan = z.infer<typeof EnvironmentPlan>;

export async function planEnvironmentWithCodex(input: {
  runId: string;
  sandbox: string;
  codexHome: string;
  hintedCommand?: string;
}): Promise<EnvironmentPlan> {
  const { runId } = input;
  emit(runId, "codex.progress", { text: "Codex is reading the project to plan its setup" });

  const prompt = `Inspect this repository and report how to install its dependencies and run its existing test suite.

Read the manifests, lockfiles, CI configuration, and README. Do not modify
anything and do not attempt to run commands — you are planning, not executing.
Atlas will run what you return inside an isolated container.

Rules for the commands you return:
- a single command each, no shell chaining (no ;  &&  |  \`  $( )
- use the project's own package manager and test runner
- prefer the reproducible install when a lockfile is present
- installCommand may be null if dependencies resolve during the test run

${input.hintedCommand ? `The operator suggested: \`${input.hintedCommand}\`. Use it if the repository supports it.\n` : ""}`;

  // Written by hand rather than derived: the SDK wants a plain JSON Schema and
  // the repository is on Zod v4, whose internals the converters do not match.
  const outputSchema = {
    type: "object",
    additionalProperties: false,
    required: ["installCommand", "testCommand", "reasoning"],
    properties: {
      installCommand: {
        type: ["string", "null"],
        description: "Single command to install dependencies, or null if none is needed.",
      },
      testCommand: {
        type: "string",
        description: "Single command that runs the existing test suite.",
      },
      reasoning: {
        type: "string",
        description: "What in the repository led to these commands.",
      },
    },
  } as const;

  let parsed: EnvironmentPlan;
  try {
    const codex = new Codex({ apiKey: process.env.CODEX_API_KEY || process.env.OPENAI_API_KEY });
    const thread = codex.startThread({
      workingDirectory: input.sandbox,
      sandboxMode: "read-only",
      approvalPolicy: "never",
      networkAccessEnabled: false,
      modelReasoningEffort: "medium",
    });
    const result = await thread.run(prompt, {
      outputSchema,
      signal: AbortSignal.timeout(PLAN_TIMEOUT_MS),
    });
    const raw = typeof result.finalResponse === "string" ? JSON.parse(result.finalResponse) : result.finalResponse;
    parsed = EnvironmentPlan.parse(raw);
  } catch (error) {
    if (!hasGeminiKey() || !isProviderAvailabilityError(error)) {
      throw new Error("Codex did not return a usable environment plan. Supply the test command manually.", { cause: error });
    }
    emit(runId, "codex.progress", { text: "Codex quota is unavailable; Gemini 3.1 Pro Preview is planning the environment" });
    parsed = EnvironmentPlan.parse(await planEnvironmentWithGemini(input));
  }

  // The commands are about to be executed, so they are validated here rather
  // than trusted because a model produced them.
  if (!isSafeCustomCommand(parsed.testCommand)) {
    throw new Error(`The environment planner returned an unsafe test command: ${parsed.testCommand}`);
  }
  if (parsed.installCommand && !isSafeCustomCommand(parsed.installCommand)) {
    throw new Error(`The environment planner returned an unsafe install command: ${parsed.installCommand}`);
  }

  emit(runId, "codex.progress", {
    text: `Plan: install \`${parsed.installCommand ?? "none"}\` · test \`${parsed.testCommand}\``,
  });
  return parsed;
}
