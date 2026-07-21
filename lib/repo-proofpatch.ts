import "server-only";

import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { access, chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Codex, type ThreadEvent } from "@openai/codex-sdk";
import { emit } from "@/lib/bus";
import {
  assertEnvironmentUnchanged,
  freezeEnvironment,
  type FrozenEnvironment,
} from "@/lib/agents/env-freeze";
import { planEnvironmentWithCodex } from "@/lib/agents/env-setup";
import {
  ALL_TEST_COMMANDS,
  CUSTOM_IMAGES,
  CUSTOM_STACK,
  isSafeCustomCommand,
  isTestPath,
  stackForCommand,
  type Stack,
} from "@/lib/stacks";
import { createInstallationToken, createPullRequest, revokeInstallationToken } from "@/lib/github/app";
import {
  GIT_ASKPASS_SCRIPT,
  gitCredentialEnvironment,
  hardenedGitArguments,
  githubRepositoryUrl,
} from "@/lib/github/git-auth";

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
// Codex sometimes returns without editing. Retry the repair a few times before
// giving up, so that non-determinism does not surface as a user-facing failure.
const MAX_REPAIR_ATTEMPTS = 3;
const MAX_CHANGED_FILES = 24;
const MAX_DIFF_BYTES = 256 * 1024;
/** Every command any supported stack may run. See lib/stacks.ts. */
const ALLOWED_TEST_COMMANDS = new Set(ALL_TEST_COMMANDS);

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

/**
 * Resolve a command to the stack that will run it.
 *
 * A known command maps to its stack. Anything else runs as a custom stack in a
 * curated image — the container, not this function, is the security boundary
 * (see lib/stacks.ts), so the only checks here are that the command cannot
 * chain a second one and that the image is one we offer.
 */
function resolveRun(command: string, imageId?: string): { command: string; stack: Stack } {
  const normalized = command.trim().replace(/\s+/g, " ");

  const known = stackForCommand(normalized);
  if (known) return { command: normalized, stack: known };

  if (!isSafeCustomCommand(normalized)) {
    throw new Error(
      `Rejected command "${normalized}": custom commands must be a single command with no shell chaining.`,
    );
  }

  const selected = CUSTOM_IMAGES.find((entry) => entry.id === imageId);
  if (imageId && !selected) {
    throw new Error(`Unknown runner image "${imageId}".`);
  }

  return {
    command: normalized,
    stack: { ...CUSTOM_STACK, image: selected?.image ?? CUSTOM_STACK.image },
  };
}

function safeProcessEnv(home: string) {
  // Codex authenticates to the model API with this key. On a developer machine
  // it can fall back to a `codex login` session in ~/.codex, which is why the
  // key being absent here went unnoticed — but a fresh server has no such
  // session, and without the key Codex gets 401 Unauthorized and edits nothing,
  // surfacing as "Codex produced no changes". This env is for the Codex process
  // on the host, not the untrusted repository code, which runs in a separate
  // container with no Atlas environment at all — so passing Codex its own key
  // does not expose it to the repository.
  const apiKey = process.env.CODEX_API_KEY || process.env.OPENAI_API_KEY;
  return {
    PATH: process.env.PATH || "/usr/local/bin:/usr/bin:/bin",
    HOME: home,
    TMPDIR: path.join(home, ".tmp"),
    CI: "1",
    NO_COLOR: "1",
    LANG: "C.UTF-8",
    LC_ALL: "C.UTF-8",
    npm_config_cache: path.join(home, ".npm"),
    ...(apiKey ? { OPENAI_API_KEY: apiKey, CODEX_API_KEY: apiKey } : {}),
  };
}

function codexSandboxMode(): "workspace-write" | "danger-full-access" | "read-only" {
  const value = process.env.ATLAS_CODEX_SANDBOX?.trim();
  return value === "danger-full-access" || value === "read-only" ? value : "workspace-write";
}

function runnerName(runId: string) {
  return `atlas-${runId.toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, 40) || "run"}`;
}

async function removeRunner(name: string) {
  await exec("docker", ["rm", "-f", name], { timeout: 15_000, env: dockerProcessEnv() }).catch(() => undefined);
}

async function removeVolume(name: string) {
  await exec("docker", ["volume", "rm", "-f", name], { timeout: 15_000, env: dockerProcessEnv() }).catch(() => undefined);
}

function dockerProcessEnv() {
  return {
    PATH: process.env.PATH || "/usr/local/bin:/usr/bin:/bin",
    HOME: process.env.HOME || tmpdir(),
    NODE_ENV: process.env.NODE_ENV || "production",
    ...(process.env.DOCKER_HOST ? { DOCKER_HOST: process.env.DOCKER_HOST } : {}),
  };
}

async function runInContainer(input: {
  command: string;
  cwd: string;
  timeout: number;
  name: string;
  dependencyVolume: string;
  network: boolean;
  stack: Stack;
}) {
  await removeRunner(input.name);
  // Run as the uid that owns the cloned sandbox. With --cap-drop ALL the
  // container root has no CAP_DAC_OVERRIDE, so it cannot write to files owned
  // by the host user — which broke any tool (pnpm, yarn) that writes to the
  // project root rather than only into node_modules. Matching the owner's uid
  // restores those writes without granting a capability back.
  //
  // When running as that uid, the root-owned named dependency volume is not
  // writable either, so it is dropped and dependencies install into the
  // bind-mounted workspace. The volume is only a cache; correctness first.
  const uid = typeof process.getuid === "function" ? process.getuid() : null;
  const gid = typeof process.getgid === "function" ? process.getgid() : null;
  const asOwner = uid != null && gid != null;

  const dockerArgs = [
    "run", "--rm", "--name", input.name,
    "--cpus", "2", "--memory", "3072m", "--pids-limit", "512",
    "--cap-drop", "ALL", "--security-opt", "no-new-privileges",
    "--network", input.network ? "bridge" : "none",
    "--tmpfs", "/tmp:rw,noexec,nosuid,size=512m",
    "-e", "CI=1", "-e", "NO_COLOR=1", "-e", "HOME=/tmp/atlas-home",
    "-e", "COREPACK_ENABLE_DOWNLOAD_PROMPT=0", "-e", "npm_config_cache=/tmp/.npm",
    "-e", "XDG_CACHE_HOME=/tmp/.cache", "-e", "PNPM_HOME=/tmp/.pnpm",
    ...(asOwner ? ["--user", `${uid}:${gid}`] : []),
    "-v", `${input.cwd}:/workspace`, "-w", "/workspace",
    // Only cache dependencies in a named volume when running as container root;
    // under --user the root-owned volume is unwritable, so skip it.
    ...(asOwner
      ? []
      : [
          "--mount",
          `type=volume,source=${input.dependencyVolume},target=${
            input.stack.dependencyPath.startsWith("/")
              ? input.stack.dependencyPath
              : `/workspace/${input.stack.dependencyPath}`
          }`,
        ]),
    input.stack.image,
    "sh", "-lc", input.command,
  ];
  try {
    const { stdout, stderr } = await exec("docker", dockerArgs, {
      timeout: input.timeout,
      maxBuffer: 8 * 1024 * 1024,
      env: dockerProcessEnv(),
    });
    return { ok: true, output: `${stdout}${stderr}`.trim() };
  } catch (error) {
    const failure = error as { stdout?: string; stderr?: string; message?: string };
    return {
      ok: false,
      output: `${failure.stdout ?? ""}${failure.stderr ?? ""}`.trim() || (failure.message ?? "failed"),
    };
  } finally {
    await removeRunner(input.name);
  }
}

const git = (
  cwd: string,
  args: string[],
  timeout = 60_000,
  env?: NodeJS.ProcessEnv,
) => exec("git", hardenedGitArguments(args), { cwd, timeout, maxBuffer: 8 * 1024 * 1024, env });

function tail(output: string, lines = 24) {
  return output.split("\n").slice(-lines).join("\n");
}

async function exists(file: string) {
  return access(file).then(() => true, () => false);
}

/** Confirm the checkout really is the stack the chosen command belongs to. */
async function assertStackPresent(cwd: string, stack: Stack) {
  // A custom stack declares no markers: the operator chose the command.
  if (stack.detect.length === 0) return;
  for (const marker of stack.detect) {
    if (marker.includes("*")) {
      // Cheap glob: only used for patterns like "*.gemspec".
      const suffix = marker.replace("*", "");
      const { stdout } = await exec("ls", ["-1", cwd], { timeout: 10_000 }).catch(() => ({ stdout: "" }));
      if (stdout.split("\n").some((f) => f.trim().endsWith(suffix))) return;
    } else if (await exists(path.join(cwd, marker))) {
      return;
    }
  }
  throw new Error(
    `This does not look like a ${stack.label} repository — expected one of: ${stack.detect.join(", ")}.`,
  );
}

/**
 * The install command a repository's lockfile actually implies.
 *
 * The lockfile is unambiguous where a planner guesses: pnpm-lock.yaml means
 * pnpm, yarn.lock means yarn, bun.lockb means bun, package-lock.json means npm.
 * Codex's environment plan returned `npm ci` for a pnpm monorepo, which fails
 * immediately because there is no package-lock.json — so the lockfile overrides
 * the guess.
 *
 * pnpm and yarn are not in the base node image; `corepack enable` activates the
 * shims the Node distribution already ships, and the install step is the one
 * phase allowed network access, so it can fetch the pinned manager. Returns null
 * when no JS lockfile is present, so non-JS stacks are unaffected.
 */
// corepack ships with Node but `corepack enable` symlinks into /usr/local/bin,
// which the non-root container user cannot write. Enabling into a tmpfs dir and
// prepending it to PATH makes pnpm/yarn available to every command — install
// and test alike — without root. Verified installing a real pnpm monorepo in
// ~20s this way.
const COREPACK_PREFIX =
  "mkdir -p /tmp/bin && corepack enable --install-directory /tmp/bin >/dev/null 2>&1 && export PATH=/tmp/bin:$PATH";

/**
 * The JS package manager a repository's lockfile implies, and the shell prefix
 * that makes it runnable in the hardened container.
 *
 * The lockfile is ground truth where a planner guesses: Codex returned `npm ci`
 * for a pnpm monorepo, which cannot succeed because there is no
 * package-lock.json. `prefix` is prepended to BOTH the install and the test
 * command so the same manager runs in both phases; it is empty for npm (already
 * present) and null overall when no JS lockfile exists, leaving non-JS stacks
 * untouched.
 */
async function jsRunEnvironment(
  cwd: string,
): Promise<{ install: string; prefix: string } | null> {
  if (await exists(path.join(cwd, "pnpm-lock.yaml"))) {
    return { install: `${COREPACK_PREFIX} && pnpm install --frozen-lockfile`, prefix: `${COREPACK_PREFIX} && ` };
  }
  if (await exists(path.join(cwd, "yarn.lock"))) {
    return { install: `${COREPACK_PREFIX} && yarn install --frozen-lockfile`, prefix: `${COREPACK_PREFIX} && ` };
  }
  if (await exists(path.join(cwd, "package-lock.json"))) {
    return { install: "npm ci", prefix: "" };
  }
  return null;
}

async function installDependencies(cwd: string, name: string, dependencyVolume: string, stack: Stack) {
  await assertStackPresent(cwd, stack);
  // A JS lockfile decides the install command regardless of the stack default,
  // so a pnpm or yarn repo is not force-fed `npm ci`.
  const jsEnv = await jsRunEnvironment(cwd);
  const hasLock = stack.lockFile ? await exists(path.join(cwd, stack.lockFile)) : false;
  const command = jsEnv?.install ?? stack.install(hasLock);
  // Some stacks (Maven, Gradle) resolve dependencies during the test run.
  if (!command) return { ok: true, output: `${stack.label}: dependencies resolve during the test run` };
  return runInContainer({ command, cwd, name, dependencyVolume, network: true, timeout: TEST_TIMEOUT_MS, stack });
}

function redact(value: string, token: string) {
  return token ? value.replaceAll(token, "[REDACTED_GITHUB_TOKEN]") : value;
}

function mapCodexEvent(runId: string, event: ThreadEvent) {
  if (event.type === "item.completed" && event.item.type === "file_change") {
    for (const change of event.item.changes) {
      emit(runId, "codex.file_change", { path: change.path, kind: change.kind });
    }
  }
  if (event.type === "item.started" && event.item.type === "command_execution") {
    emit(runId, "codex.progress", { text: "Codex is inspecting the restricted working tree" });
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
  /**
   * The branch to clone, repair, and open the pull request against. Defaults to
   * the default branch. A failed deployment usually happened on a feature
   * branch, not production, so ProofPatch has to be able to reproduce and fix
   * the failure where it actually occurred — cloning production would find
   * nothing wrong. The PR targets this same branch, so the fix lands where the
   * break is rather than on a branch that was already green.
   */
  targetBranch?: string;
  testCommand: string;
  /** Curated runner image id; only consulted for custom (unrecognised) commands. */
  runnerImageId?: string;
  /** Let Codex prepare the environment and choose the test command itself. */
  agenticSetup?: boolean;
  openPullRequest?: boolean;
}): Promise<RepoProofResult> {
  const { runId } = input;
  const targetBranch = input.targetBranch?.trim() || input.defaultBranch;
  const { command: testCommand, stack } = resolveRun(input.testCommand, input.runnerImageId);
  const sandbox = await mkdtemp(path.join(tmpdir(), "atlas-repo-"));
  const codexHome = await mkdtemp(path.join(tmpdir(), "atlas-codex-"));
  const containerName = runnerName(runId);
  const dependencyVolume = `${containerName}-deps`;
  const askPassPath = path.join(codexHome, "git-askpass.mjs");
  let token = "";

  try {
    // ── 1. clone the real repository ────────────────────────────────────────
    emit(runId, "codex.progress", { text: `Cloning ${input.fullName}` });
    token = await createInstallationToken(input.installationId);
    const repositoryUrl = githubRepositoryUrl(input.fullName);
    await writeFile(askPassPath, GIT_ASKPASS_SCRIPT, { encoding: "utf8", mode: 0o700 });
    await chmod(askPassPath, 0o700);
    const gitEnv = gitCredentialEnvironment({
      token,
      askPassPath,
      home: codexHome,
      path: process.env.PATH,
    });
    emit(runId, "codex.progress", { text: `Checking out ${targetBranch}` });
    await git(
      tmpdir(),
      ["clone", "--depth", "1", "--branch", targetBranch, repositoryUrl, sandbox],
      CLONE_TIMEOUT_MS,
      gitEnv,
    );

    await mkdir(path.join(codexHome, ".tmp"), { recursive: true });
    await mkdir(path.join(codexHome, ".npm"), { recursive: true });
    emit(runId, "codex.progress", { text: "Installing dependencies in an isolated container" });
    let effectiveCommand = testCommand;
    let frozen: FrozenEnvironment;

    // Detected once here and reused. pnpm and yarn are provisioned by
    // `corepack enable`, which downloads the pinned manager on first use — so
    // the before/after proof runs need network, not just the install step.
    // With it off, corepack cannot fetch pnpm and BOTH runs fail for that
    // reason rather than the code under test, making every pnpm/yarn proof a
    // false negative. npm is built into the image and stays fully offline.
    const jsEnvGlobal = await jsRunEnvironment(sandbox);
    const proofNetwork = jsEnvGlobal !== null && jsEnvGlobal.prefix !== "";

    if (input.agenticSetup) {
      // Codex PLANS the setup — read-only and offline. It never executes on
      // the host; the commands it returns are run in the same container as
      // every other phase, so agentic setup does not widen the sandbox.
      const plan = await planEnvironmentWithCodex({
        runId,
        sandbox,
        codexHome,
        hintedCommand: testCommand || undefined,
      });
      // The lockfile overrides the plan's install command and supplies the
      // prefix that makes the right package manager runnable. Codex plans from
      // reading the repo and can return `npm ci` for a pnpm project, which
      // cannot succeed. Fall back to the plan only when no JS lockfile is
      // present (a non-JS project, or one that installs during the test run).
      const jsEnv = await jsRunEnvironment(sandbox);
      // Wrap the test command so pnpm/yarn is on PATH when it runs too.
      effectiveCommand = jsEnv ? `${jsEnv.prefix}${plan.testCommand}` : plan.testCommand;

      const installCommand = jsEnv?.install ?? plan.installCommand;
      if (installCommand) {
        emit(runId, "codex.progress", {
          text: `Installing in container: ${jsEnv ? jsEnv.install.split("&& ").pop() : installCommand}${jsEnv && jsEnv.install !== plan.installCommand ? " (from lockfile)" : ""}`,
        });
        const installed = await runInContainer({
          command: installCommand,
          cwd: sandbox,
          name: `${containerName}-install`,
          dependencyVolume,
          network: true, // install is the only step allowed to reach the network
          timeout: TEST_TIMEOUT_MS,
          stack,
        });
        if (!installed.ok) {
          throw new Error(`Planned install failed:\n${tail(redact(installed.output, token))}`);
        }
      }

      // Freeze immediately: from here the environment is evidence, not input.
      frozen = await freezeEnvironment(sandbox, effectiveCommand);
      emit(runId, "codex.progress", {
        text: `Environment frozen · ${Object.keys(frozen.hashes).length} manifest and build files locked`,
      });
    } else {
      const installed = await installDependencies(sandbox, `${containerName}-install`, dependencyVolume, stack);
      if (!installed.ok) throw new Error(`Dependency install failed:\n${tail(redact(installed.output, token))}`);
      // Make pnpm/yarn available to the test command in this path too.
      const jsEnv = await jsRunEnvironment(sandbox);
      if (jsEnv) effectiveCommand = `${jsEnv.prefix}${effectiveCommand}`;
      frozen = await freezeEnvironment(sandbox, effectiveCommand);
    }

    // ── 2. reproduce: the test must genuinely fail ──────────────────────────
    emit(runId, "codex.progress", { text: `Reproducing with \`${testCommand}\`` });
    const before = await runInContainer({ command: effectiveCommand, cwd: sandbox, name: `${containerName}-before`, dependencyVolume, network: proofNetwork, timeout: TEST_TIMEOUT_MS, stack });
    if (before.ok) {
      throw new Error(
        "Nothing to prove: the test command already passes on this repository. " +
          "Atlas only ships a fix when it can first reproduce a real failure.",
      );
    }
    emit(runId, "verify.output", { line: `× \`${testCommand}\` fails on ${input.fullName} (reproduced)` });

    // ── 3. Codex repairs the real working tree, offline ─────────────────────
    // Codex is a language model and occasionally returns without editing
    // anything — a real, observed failure mode that has nothing to do with the
    // bug being unfixable. Rather than surface "Codex produced no changes" and
    // make the operator re-run by hand, retry the repair a few times, each on
    // a fresh thread and with a firmer instruction. Only a genuinely empty
    // result after every attempt is reported as no change.
    const codex = new Codex({
      apiKey: process.env.CODEX_API_KEY || process.env.OPENAI_API_KEY,
      env: safeProcessEnv(codexHome),
    });

    let files: string[] = [];
    for (let attempt = 1; attempt <= MAX_REPAIR_ATTEMPTS; attempt++) {
      emit(runId, "codex.progress", {
        text:
          attempt === 1
            ? "Codex is repairing the working tree"
            : `Codex made no edit — retrying the repair (attempt ${attempt} of ${MAX_REPAIR_ATTEMPTS})`,
      });

      const thread = codex.startThread({
        workingDirectory: sandbox,
        // Codex's workspace-write sandbox uses bubblewrap, which needs an
        // unprivileged user namespace to set up its network isolation. Many
        // Linux servers restrict those (Ubuntu ships
        // kernel.apparmor_restrict_unprivileged_userns=1), and bwrap then fails
        // with "loopback: Failed RTM_NEWADDR" and Codex edits nothing. Where
        // that is the case, ATLAS_CODEX_SANDBOX=danger-full-access runs Codex
        // without the OS sandbox. It is acceptable there because the real proof
        // executes in the isolated Docker container regardless, Codex only edits
        // a disposable clone, and real-repository ProofPatch is already scoped
        // to a trusted host. The default stays workspace-write.
        sandboxMode: codexSandboxMode(),
        approvalPolicy: "never",
        networkAccessEnabled: false,
        modelReasoningEffort: "medium",
        additionalDirectories: [codexHome],
      });

      const { events } = await thread.runStreamed(
        `The command \`${testCommand}\` currently fails in this repository. Make it pass.

Rules:
- You MUST edit files in the working tree. Returning without changing anything is not acceptable.
- Fix the source. Do NOT edit, delete, skip, weaken, or rewrite tests to make them pass.
- Do not add or upgrade dependencies.
- Keep the change as small as possible and scoped to the actual cause.
- Do not run package scripts or tests. Atlas runs the proof independently in an isolated container.

Failing output:
${tail(before.output, 40)}`,
        { signal: AbortSignal.timeout(CODEX_TIMEOUT_MS) },
      );
      for await (const event of events) mapCodexEvent(runId, event);

      // Compare against HEAD, not the index, so a staged deletion — a valid
      // repair for a bad import — is seen. `git diff` alone shows only unstaged
      // changes and would miss it.
      await git(sandbox, ["add", "-N", "."], 60_000, gitEnv);
      const { stdout: nameOutput } = await git(sandbox, ["diff", "HEAD", "--name-only"], 60_000, gitEnv);
      files = [...new Set(nameOutput.split("\n").map((file) => file.trim()).filter(Boolean))];
      if (files.length > 0) break;
    }

    // ── 4. guardrail: tests must not have been touched ──────────────────────
    if (files.length === 0) throw new Error("Codex produced no changes");
    if (files.length > MAX_CHANGED_FILES) throw new Error(`Refusing an oversized patch touching ${files.length} files.`);

    // The repair may only touch source. If it changed how the project builds
    // or tests, the before/after comparison is no longer like-for-like.
    await assertEnvironmentUnchanged(sandbox, frozen);

    const touchedTests = files.filter((f) => isTestPath(f, stack));
    if (touchedTests.length) {
      throw new Error(`Refusing the patch: it modifies tests (${touchedTests.join(", ")}). The proof would be meaningless.`);
    }

    // ── 5. prove: the same command must now pass ────────────────────────────
    emit(runId, "codex.progress", { text: `Re-running \`${testCommand}\`` });
    const after = await runInContainer({ command: effectiveCommand, cwd: sandbox, name: `${containerName}-after`, dependencyVolume, network: proofNetwork, timeout: TEST_TIMEOUT_MS, stack });
    emit(runId, "verify.output", {
      line: after.ok
        ? `✓ \`${testCommand}\` passes after the patch (proved on ${input.fullName})`
        : `! \`${testCommand}\` still fails — patch rejected`,
    });
    if (!after.ok) {
      throw new Error(`Patch rejected because \`${testCommand}\` still fails:\n${tail(after.output)}`);
    }

    // HEAD again, for the same reason: the patch content must include staged
    // deletions, not only unstaged edits.
    const { stdout: diff } = await git(sandbox, ["diff", "HEAD", "--", ...files], 60_000, gitEnv);

    // The proof is complete here. Emit it now rather than after the optional
    // pull-request step: pushing a branch and calling the GitHub API can take
    // tens of seconds, and the operator should not watch a spinner while the
    // result is already known. It also keeps the verdict independent of
    // whether the PR succeeds — a protected branch must not turn a genuine
    // red-to-green proof into a reported failure.
    emit(runId, "verify.result", {
      passed: after.ok,
      tests: [{ name: `${input.fullName} · ${effectiveCommand}`, status: after.ok ? "pass" : "fail" }],
    });
    if (Buffer.byteLength(diff, "utf8") > MAX_DIFF_BYTES) {
      throw new Error("Refusing a patch larger than 256 KiB.");
    }
    const branch = `atlas/proofpatch-${Date.now().toString(36)}`;

    const result: RepoProofResult = {
      repository: input.fullName,
      testCommand: effectiveCommand,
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
      await git(sandbox, ["checkout", "-b", branch], 60_000, gitEnv);
      // Stage the whole tree, no pathspec. Codex may already have staged part
      // of its repair (a `git rm` for the bad-import fix stages the deletion),
      // and `git add -- <that path>` then matches nothing and aborts with "did
      // not match any files" — which is how a proven, delete-only repair failed
      // at the final step and opened no pull request. `git add -A` stages every
      // real change, honours .gitignore (node_modules and the dist build output
      // stay out), and cannot hit that pathspec error. The change set was
      // already validated above via the files list; this only commits it.
      await git(sandbox, ["add", "-A"], 60_000, gitEnv);
      await git(sandbox, ["-c", "user.name=Atlas", "-c", "user.email=atlas@users.noreply.github.com", "commit", "-m", `Atlas ProofPatch: make \`${testCommand}\` pass`], 60_000, gitEnv);
      await git(sandbox, ["push", "origin", branch], CLONE_TIMEOUT_MS, gitEnv);

      const pr = await createPullRequest({
        token,
        fullName: input.fullName,
        head: branch,
        // PR back into the branch that failed, not the default branch.
        base: targetBranch,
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
      emit(runId, "patch.pr", { url: pr.htmlUrl, number: pr.number });
    }

    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : "ProofPatch failed";
    throw new Error(redact(message, token));
  } finally {
    await removeRunner(`${containerName}-install`);
    await removeRunner(`${containerName}-before`);
    await removeRunner(`${containerName}-after`);
    await removeVolume(dependencyVolume);
    if (token) await revokeInstallationToken(token).catch(() => undefined);
    await rm(sandbox, { recursive: true, force: true });
    await rm(codexHome, { recursive: true, force: true });
  }
}

export { ALLOWED_TEST_COMMANDS };
