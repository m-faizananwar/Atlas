import "server-only";

import { execFile } from "node:child_process";
import { lstat, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { Agent, run, tool } from "@openai/agents";
import { z } from "zod";
import { emit } from "@/lib/bus";
import { geminiReasoningModel } from "@/lib/agents/model-provider";

const exec = promisify(execFile);
const MAX_READ_BYTES = 120_000;
const SOURCE_FILE = /\.(?:[cm]?[jt]sx?|py|go|rs|rb|php|java|kt|kts|swift|scala|exs?|cs|dart|hs|clj|c|cc|cpp|h|hpp)$/i;
const FORBIDDEN = /(^|\/)(?:test|tests|spec|__tests__|\.github)(\/|$)|(?:^|\/)(?:package\.json|package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb|pyproject\.toml|requirements[^/]*\.txt|go\.mod|go\.sum|Cargo\.toml|Cargo\.lock|Gemfile(?:\.lock)?|pom\.xml|build\.gradle(?:\.kts)?|Dockerfile|docker-compose\.ya?ml)$/i;

async function trackedFiles(sandbox: string) {
  const { stdout } = await exec("git", ["ls-files"], { cwd: sandbox, timeout: 30_000 });
  return stdout.split("\n").map((file) => file.trim()).filter(Boolean);
}

function safePath(sandbox: string, relative: string) {
  const normalized = relative.replaceAll("\\", "/").replace(/^\.\//, "");
  const absolute = path.resolve(sandbox, normalized);
  if (!normalized || absolute === sandbox || !absolute.startsWith(`${path.resolve(sandbox)}${path.sep}`)) {
    throw new Error("Path escapes the disposable repository");
  }
  return { normalized, absolute };
}

export async function planEnvironmentWithGemini(input: {
  runId: string;
  sandbox: string;
  hintedCommand?: string;
}) {
  const files = await trackedFiles(input.sandbox);
  const candidates = files.filter((file) =>
    /(^|\/)(?:package\.json|package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb|pyproject\.toml|requirements[^/]*\.txt|go\.mod|Cargo\.toml|Gemfile|pom\.xml|build\.gradle(?:\.kts)?|README\.md|Dockerfile|\.github\/workflows\/[^/]+\.ya?ml)$/i.test(file),
  ).slice(0, 40);

  const readProjectFile = tool({
    name: "read_project_file",
    description: "Read one listed manifest, lockfile, workflow, Dockerfile, or README.",
    parameters: z.object({ path: z.string() }),
    execute: async ({ path: file }) => {
      if (!candidates.includes(file)) return `Unavailable: ${file}`;
      const target = safePath(input.sandbox, file);
      const stat = await lstat(target.absolute);
      if (stat.isSymbolicLink()) return `Refusing symlink: ${file}`;
      return (await readFile(target.absolute, "utf8")).slice(0, MAX_READ_BYTES);
    },
  });

  const Plan = z.object({
    installCommand: z.string().max(200).nullable(),
    testCommand: z.string().min(2).max(200),
    reasoning: z.string().max(600),
  });
  const choice = geminiReasoningModel();
  const agent = new Agent({
    name: "Gemini Environment Planner",
    model: choice.model,
    tools: [readProjectFile],
    outputType: Plan,
    instructions: `Plan how to install dependencies and run the existing test suite. Read the relevant files first. Return one command per field with no shell chaining. Use the repository's own package manager and reproducible lockfile install. installCommand may be null. Never modify anything.`,
  });
  const result = await run(
    agent,
    `Available files:\n${candidates.map((file) => `- ${file}`).join("\n")}\n${input.hintedCommand ? `Operator hint: ${input.hintedCommand}` : ""}`,
    { maxTurns: 16, signal: AbortSignal.timeout(180_000) },
  );
  if (!result.finalOutput) throw new Error("Gemini did not return an environment plan");
  return Plan.parse(result.finalOutput);
}

export async function repairWithGemini(input: {
  runId: string;
  sandbox: string;
  testCommand: string;
  failureOutput: string;
}) {
  const tracked = new Set(await trackedFiles(input.sandbox));
  const readable = [...tracked].filter((file) => !file.startsWith(".git/")).slice(0, 1_500);
  const changed = new Set<string>();

  const listFiles = tool({
    name: "list_files",
    description: "List tracked repository files available for inspection.",
    parameters: z.object({}),
    execute: async () => readable.join("\n"),
  });
  const readSourceFile = tool({
    name: "read_source_file",
    description: "Read a tracked repository file before deciding how to repair the source.",
    parameters: z.object({ path: z.string() }),
    execute: async ({ path: file }) => {
      if (!tracked.has(file)) return `Unavailable: ${file}`;
      const target = safePath(input.sandbox, file);
      const stat = await lstat(target.absolute);
      if (stat.isSymbolicLink()) return `Refusing symlink: ${file}`;
      return (await readFile(target.absolute, "utf8")).slice(0, MAX_READ_BYTES);
    },
  });
  const writeSourceFile = tool({
    name: "write_source_file",
    description: "Replace one tracked source file with repaired content. Tests, manifests, lockfiles, workflows, generated files, and new files are forbidden.",
    parameters: z.object({ path: z.string(), content: z.string().max(MAX_READ_BYTES) }),
    execute: async ({ path: file, content }) => {
      if (!tracked.has(file) || !SOURCE_FILE.test(file) || FORBIDDEN.test(file)) {
        return `Refused: ${file} is not an editable tracked source file.`;
      }
      const target = safePath(input.sandbox, file);
      const stat = await lstat(target.absolute);
      if (stat.isSymbolicLink()) return `Refused symlink: ${file}`;
      await writeFile(target.absolute, content, "utf8");
      changed.add(file);
      emit(input.runId, "codex.file_change", { path: file, kind: "update", provider: "gemini" });
      return `Updated ${file}`;
    },
  });

  const choice = geminiReasoningModel();
  const agent = new Agent({
    name: "Gemini ProofPatch Fallback",
    model: choice.model,
    tools: [listFiles, readSourceFile, writeSourceFile],
    instructions: `Repair the source code causing the supplied test failure. Inspect files before editing. You must use write_source_file for the smallest source-only fix. Never modify tests, manifests, lockfiles, CI, generated files, or dependencies. Do not run commands: Atlas independently reruns the exact test in its isolated container.`,
  });
  await run(
    agent,
    `The command ${JSON.stringify(input.testCommand)} fails. Repair the actual cause.\n\nFailing output:\n${input.failureOutput.slice(-12_000)}`,
    { maxTurns: 30, signal: AbortSignal.timeout(240_000) },
  );
  if (changed.size === 0) throw new Error("Gemini produced no source changes");
  return [...changed];
}
