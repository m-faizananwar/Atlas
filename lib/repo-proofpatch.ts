import "server-only";

import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Codex, type ThreadEvent } from "@openai/codex-sdk";
import { emit } from "@/lib/bus";
import { createInstallationToken, createPullRequest } from "@/lib/github/app";

const exec = promisify(execFile);

/**
 * ProofPatch against a repository the user actually connected.
 *
 * This is the same proof gate as the seeded scenario, pointed at real code:
 *
 *   clone (installation token, depth 1)
 *     → run the project's own test command
 *     → it MUST FAIL, or there is nothing to prove and we stop
 *     → Codex repairs the working tree, offline, in a temp sandbox
 *     → run the SAME command again
 *     → it MUST PASS
 *     → only then can a branch be pushed and a PR opened
 *
 * Nothing here is seeded. The failure, the patch, and the proof all come from
 * the user's repository.
 */

const CLONE_TIMEOUT_MS = 120_000;
const TEST_TIMEOUT_MS = 180_000;
const CODEX_TIMEOUT_MS = 240_000;

/** Only these commands may be run as a project's test step. */
const ALLOWED_TEST_COMMANDS = new Set([
  "npm test",
  "npm run test",
  "pnpm test",
  "yarn test",
  "node --test",
  "npx vitest run",
  "npx jest",
  "pytest",
  "go test ./...",
  "cargo test",
]);

export type RepoProofResult = {
  repository: string;
  testCommand: string;
  failedBefore: boolean;
  passedAfter: boolean;
  beforeOutput: string;
  afterOutput: string;
  diff: string;
  files: string[];
  branch: string;
  pullRequestUrl?: string;
};

function assertAllowedCommand(command: string) {
  const normalized = command.trim().replace(/\s+/g, " ");
  if (!ALLOWED_TEST_COMMANDS.has(normalized)) {
    throw new Error(
      `Test command not allowed: "${normalized}". Allowed: ${[...ALLOWED_TEST_COMMANDS].join(", ")}`,
    );
  }
  return normalized;
}

async function run(command: string, cwd: string, timeout: number) {
  const [file, ...args] = command.split(" ");
  try {
    const { stdout, stderr } = await exec(file, args, {
      cwd,
      timeout,
      maxBuffer: 8 * 1024 * 1024,
      env: { ...process.env, CI: "1", NO_COLOR: "1" },
    });
    return { ok: true, output: `${stdout}${stderr}`.trim() };
  } catch (error) {
    const failure = error as { stdout?: string; stderr?: string; message?: string };
    return {
      ok: false,
      output: `${failure.stdout ?? ""}${failure.stderr ?? ""}`.trim() || (failure.message ?? "failed"),
    };
  }
}

const git = (cwd: string, args: string[], timeout = 60_000) =>
  exec("git", args, { cwd, timeout, maxBuffer: 8 * 1024 * 1024 });

function tail(output: string, lines = 24) {
  return output.split("\n").slice(-lines).join("\n");
}

function mapCodexEvent(runId: string, event: ThreadEvent) {
  if (event.type === "item.completed" && event.item.type === "file_change") {
    for (const change of event.item.changes) {
      emit(runId, "codex.file_change", { path: change.path, kind: change.kind });
    }
  }
  if (event.type === "item.started" && event.item.type === "command_execution") {
    emit(runId, "codex.progress", { text: "Running the project's own test command" });
  }
  if (event.type === "turn.failed") throw new Error(event.error.message);
  if (event.type === "error") throw new Error(event.message);
  // Reasoning items and raw command output are never forwarded to the browser.
}

export async function proofPatchRepository(input: {
  runId: string;
  installationId: string;
  fullName: string;
  defaultBranch: string;
  testCommand: string;
  installCommand?: string;
  openPullRequest?: boolean;
}): Promise<RepoProofResult> {
  const { runId } = input;
  const testCommand = assertAllowedCommand(input.testCommand);
  const sandbox = await mkdtemp(path.join(tmpdir(), "atlas-repo-"));

  try {
    // ── 1. clone the real repository ────────────────────────────────────────
    emit(runId, "codex.progress", { text: `Cloning ${input.fullName}` });
    const token = await createInstallationToken(input.installationId);
    const cloneUrl = `https://x-access-token:${token}@github.com/${input.fullName}.git`;
    await exec(
      "git",
      ["clone", "--depth", "1", "--branch", input.defaultBranch, cloneUrl, sandbox],
      { timeout: CLONE_TIMEOUT_MS },
    );
    // Drop the credentialed remote immediately; re-added only to push.
    await git(sandbox, ["remote", "set-url", "origin", `https://github.com/${input.fullName}.git`]);

    if (input.installCommand) {
      emit(runId, "codex.progress", { text: "Installing dependencies" });
      const installed = await run(assertAllowedCommand(input.installCommand), sandbox, TEST_TIMEOUT_MS);
      if (!installed.ok) throw new Error(`Dependency install failed:\n${tail(installed.output)}`);
    }

    // ── 2. reproduce: the test must genuinely fail ──────────────────────────
    emit(runId, "codex.progress", { text: `Reproducing with \`${testCommand}\`` });
    const before = await run(testCommand, sandbox, TEST_TIMEOUT_MS);
    if (before.ok) {
      throw new Error(
        "Nothing to prove: the test command already passes on this repository. " +
          "Atlas only ships a fix when it can first reproduce a real failure.",
      );
    }
    emit(runId, "verify.output", { line: `× \`${testCommand}\` fails on ${input.fullName} (reproduced)` });

    // ── 3. Codex repairs the real working tree, offline ─────────────────────
    emit(runId, "codex.progress", { text: "Codex is repairing the working tree" });
    const codex = new Codex({ apiKey: process.env.CODEX_API_KEY || process.env.OPENAI_API_KEY });
    const thread = codex.startThread({
      workingDirectory: sandbox,
      sandboxMode: "workspace-write",
      approvalPolicy: "never",
      networkAccessEnabled: false,
      modelReasoningEffort: "medium",
    });

    const { events } = await thread.runStreamed(
      `The command \`${testCommand}\` currently fails in this repository. Make it pass.

Rules:
- Fix the source. Do NOT edit, delete, skip, weaken, or rewrite tests to make them pass.
- Do not add or upgrade dependencies.
- Keep the change as small as possible and scoped to the actual cause.
- Run \`${testCommand}\` yourself and stop once it passes.

Failing output:
${tail(before.output, 40)}`,
      { signal: AbortSignal.timeout(CODEX_TIMEOUT_MS) },
    );
    for await (const event of events) mapCodexEvent(runId, event);

    // ── 4. guardrail: tests must not have been touched ──────────────────────
    const { stdout: nameOutput } = await git(sandbox, ["diff", "--name-only"]);
    const files = nameOutput.split("\n").map((f) => f.trim()).filter(Boolean);
    if (files.length === 0) throw new Error("Codex produced no changes");

    const touchedTests = files.filter((f) => /(^|\/)(tests?|__tests__|spec)\//i.test(f) || /\.(test|spec)\.[a-z]+$/i.test(f));
    if (touchedTests.length) {
      throw new Error(`Refusing the patch: it modifies tests (${touchedTests.join(", ")}). The proof would be meaningless.`);
    }

    // ── 5. prove: the same command must now pass ────────────────────────────
    emit(runId, "codex.progress", { text: `Re-running \`${testCommand}\`` });
    const after = await run(testCommand, sandbox, TEST_TIMEOUT_MS);
    emit(runId, "verify.output", {
      line: after.ok
        ? `✓ \`${testCommand}\` passes after the patch (proved on ${input.fullName})`
        : `! \`${testCommand}\` still fails — patch rejected`,
    });

    const { stdout: diff } = await git(sandbox, ["diff", "--", ...files]);
    const branch = `atlas/proofpatch-${Date.now().toString(36)}`;

    const result: RepoProofResult = {
      repository: input.fullName,
      testCommand,
      failedBefore: true,
      passedAfter: after.ok,
      beforeOutput: tail(before.output),
      afterOutput: tail(after.output),
      diff: diff.trim(),
      files,
      branch,
    };

    // ── 6. only a proven patch may become a pull request ────────────────────
    if (after.ok && input.openPullRequest) {
      emit(runId, "codex.progress", { text: "Opening a pull request" });
      await git(sandbox, ["checkout", "-b", branch]);
      await git(sandbox, ["-c", "user.name=Atlas", "-c", "user.email=atlas@users.noreply.github.com", "commit", "-am", `Atlas ProofPatch: make \`${testCommand}\` pass`]);
      await git(sandbox, ["remote", "set-url", "origin", cloneUrl]);
      await git(sandbox, ["push", "origin", branch], CLONE_TIMEOUT_MS);
      await git(sandbox, ["remote", "set-url", "origin", `https://github.com/${input.fullName}.git`]);

      const pr = await createPullRequest({
        token,
        fullName: input.fullName,
        head: branch,
        base: input.defaultBranch,
        title: `Atlas ProofPatch: make \`${testCommand}\` pass`,
        body: [
          "Generated by **Atlas** and gated on an executed red → green proof.",
          "",
          `**Before** — \`${testCommand}\` failed:`,
          "```",
          tail(before.output, 15),
          "```",
          `**After** — \`${testCommand}\` passed:`,
          "```",
          tail(after.output, 15),
          "```",
          `Files changed: ${files.join(", ")}`,
          "",
          "_No test files were modified; the patch was refused if they were._",
        ].join("\n"),
      });
      result.pullRequestUrl = pr.htmlUrl;
    }

    emit(runId, "verify.result", {
      passed: after.ok,
      tests: [{ name: `${input.fullName} · ${testCommand}`, status: after.ok ? "pass" : "fail" }],
    });

    return result;
  } finally {
    await rm(sandbox, { recursive: true, force: true });
  }
}

export { ALLOWED_TEST_COMMANDS };
