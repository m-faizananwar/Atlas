import "server-only";

import { Codex } from "@openai/codex-sdk";
import { emit } from "@/lib/bus";
import { isSafeCustomCommand } from "@/lib/stacks";

/**
 * Codex-driven environment setup — the one phase with network access.
 *
 * Atlas cannot know how to build every project, so rather than hardcoding an
 * install command per stack it lets Codex inspect the checkout and work out
 * how to get the suite running: install dependencies, fix a broken build
 * config, and report the command that actually runs the tests.
 *
 * The moment setup finishes the environment is frozen (see ./env-freeze) and
 * becomes evidence rather than input. That boundary is what keeps the
 * red→green proof meaningful: an agent that could still edit manifests during
 * the repair could make a test pass for the wrong reason.
 */

const SETUP_TIMEOUT_MS = 300_000;

export async function setupEnvironmentWithCodex(input: {
  runId: string;
  sandbox: string;
  codexHome: string;
  hintedCommand?: string;
}): Promise<{ testCommand: string; summary: string }> {
  const { runId } = input;
  emit(runId, "codex.progress", { text: "Codex is preparing the test environment" });

  const codex = new Codex({ apiKey: process.env.CODEX_API_KEY || process.env.OPENAI_API_KEY });
  const thread = codex.startThread({
    workingDirectory: input.sandbox,
    sandboxMode: "workspace-write",
    approvalPolicy: "never",
    networkAccessEnabled: true, // setup only; every later phase runs offline
    modelReasoningEffort: "medium",
  });

  const prompt = `Prepare this repository so its existing test suite can run, then tell me the command that runs it.

You may:
- install dependencies with the project's own package manager
- fix a genuinely broken build or config so the suite can start
- inspect any file to work out the correct command

You must NOT:
- change what the tests assert, or delete/skip/weaken any test
- fix the failing behaviour itself — a test is expected to fail afterwards, and that failure is the point
- change dependencies to different versions unless installation is impossible without it

${input.hintedCommand ? `The operator suggested: \`${input.hintedCommand}\`. Use it if correct.\n` : ""}
Finish by replying with ONLY the test command on the final line, no backticks, no prose.
Example final line:
npm test`;

  const { events } = await thread.runStreamed(prompt, {
    signal: AbortSignal.timeout(SETUP_TIMEOUT_MS),
  });

  let lastText = "";
  for await (const event of events) {
    if (event.type === "item.completed" && event.item.type === "agent_message") {
      lastText = String((event.item as { text?: string }).text ?? "");
    }
    if (event.type === "item.started" && event.item.type === "command_execution") {
      emit(runId, "codex.progress", { text: "Codex is configuring the environment" });
    }
    if (event.type === "turn.failed") throw new Error(event.error.message);
    if (event.type === "error") throw new Error(event.message);
    // Reasoning items and raw command output are never forwarded to the browser.
  }

  const candidate = lastText.trim().split("\n").filter(Boolean).pop()?.trim() ?? "";
  const testCommand = candidate.replace(/^[`$\s]+|[`\s]+$/g, "");

  if (!testCommand || !isSafeCustomCommand(testCommand)) {
    throw new Error(
      `Codex did not return a usable test command (got: ${JSON.stringify(candidate).slice(0, 120)}). ` +
        "Supply one manually instead.",
    );
  }

  emit(runId, "codex.progress", { text: `Environment ready · test command: ${testCommand}` });
  return { testCommand, summary: lastText.slice(0, 500) };
}
