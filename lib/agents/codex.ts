import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { Codex, type ThreadEvent } from "@openai/codex-sdk";
import { emit } from "@/lib/bus";
import { createFixtureSandbox, removeFixtureSandbox, runFixtureTest } from "@/lib/verifier";
import { repairWithGemini } from "@/lib/agents/gemini-repair";
import { hasGeminiKey, isProviderAvailabilityError } from "@/lib/agents/model-provider";

const exec = promisify(execFile);
const ALLOWED_FILES = new Set(["src/cache.js"]);

async function git(cwd: string, args: string[]) {
  return exec("git", args, { cwd });
}

function commandLabel(command: string) {
  if (command.includes("--test") || command.includes("npm test")) return "Running the incident regression test";
  if (command.includes("sed") || command.includes("cat") || command.includes("rg")) return "Inspecting the scoped cache implementation";
  return "Working inside the isolated checkout-service sandbox";
}

function mapCodexEvent(runId: string, event: ThreadEvent) {
  if (event.type === "item.completed" && event.item.type === "file_change") {
    for (const change of event.item.changes) {
      emit(runId, "codex.file_change", { path: change.path, kind: change.kind, status: event.item.status });
    }
  }
  if (event.type === "item.started" && event.item.type === "command_execution") {
    emit(runId, "codex.progress", { text: commandLabel(event.item.command) });
  }
  if (event.type === "turn.failed") throw new Error(event.error.message);
  if (event.type === "error") throw new Error(event.message);
  // Deliberately never forward reasoning items or raw command output to the browser.
}

export async function patchWithCodex(runId: string) {
  const sandbox = await createFixtureSandbox("atlas-codex-");
  try {
    await git(sandbox, ["init", "--quiet"]);
    await git(sandbox, ["config", "user.name", "Atlas Fixture"]);
    await git(sandbox, ["config", "user.email", "fixture@atlas.local"]);
    await git(sandbox, ["add", "."]);
    await git(sandbox, ["commit", "--quiet", "-m", "Seed injured checkout service"]);

    const before = await runFixtureTest(sandbox);
    if (before.ok) throw new Error("Proof gate expected the regression test to fail before remediation");
    emit(runId, "verify.output", { line: "× Incident regression reproduced before Codex remediation" });

    let source: "codex" | "gemini" = "codex";
    try {
      const codex = new Codex({ apiKey: process.env.CODEX_API_KEY || process.env.OPENAI_API_KEY });
      const thread = codex.startThread({
        workingDirectory: sandbox,
        sandboxMode: "workspace-write",
        approvalPolicy: "never",
        networkAccessEnabled: false,
        model: process.env.CODEX_MODEL || undefined,
        modelReasoningEffort: "medium",
      });
      const { events } = await thread.runStreamed(`Fix the existing failing regression test.
You may modify only src/cache.js. Do not edit, delete, skip, or weaken tests. Do not add dependencies.
The v2 cache namespace can be cold immediately after migration; preserve the v2 read and safely fall back to the legacy checkout key.
Run the existing test and stop once it passes. Keep the change minimal.`, { signal: AbortSignal.timeout(90_000) });
      for await (const event of events) mapCodexEvent(runId, event);
    } catch (error) {
      if (!hasGeminiKey() || !isProviderAvailabilityError(error)) throw error;
      source = "gemini";
      emit(runId, "codex.progress", { text: "Codex is unavailable; Gemini 3.1 Pro Preview is repairing the fixture" });
      await git(sandbox, ["restore", "--source=HEAD", "--staged", "--worktree", "--", "."]);
      await repairWithGemini({
        runId,
        sandbox,
        testCommand: "npm test",
        failureOutput: before.output,
      });
    }

    let { stdout: namesOutput } = await git(sandbox, ["diff", "--name-only"]);
    let files = namesOutput.split("\n").map((name) => name.trim()).filter(Boolean);
    if (files.length === 0 && source === "codex" && hasGeminiKey()) {
      source = "gemini";
      emit(runId, "codex.progress", { text: "Codex made no edit; Gemini 3.1 Pro Preview is repairing the fixture" });
      await repairWithGemini({ runId, sandbox, testCommand: "npm test", failureOutput: before.output });
      ({ stdout: namesOutput } = await git(sandbox, ["diff", "--name-only"]));
      files = namesOutput.split("\n").map((name) => name.trim()).filter(Boolean);
    }
    if (files.length === 0) throw new Error("Codex produced no file changes");
    const disallowed = files.filter((file) => !ALLOWED_FILES.has(file));
    if (disallowed.length) throw new Error(`Codex changed files outside the allowlist: ${disallowed.join(", ")}`);

    const after = await runFixtureTest(sandbox);
    const { stdout: diff } = await git(sandbox, ["diff", "--", ...files]);
    return {
      failedBefore: !before.ok,
      passedAfter: after.ok,
      before: before.output,
      after: after.output,
      diff: diff.trim(),
      files,
      source,
      summary: `${source === "codex" ? "Codex" : "Gemini 3.1 Pro Preview"} added a scoped legacy-key fallback while the v2 cache namespace warms.`,
    };
  } finally {
    await removeFixtureSandbox(sandbox);
  }
}
