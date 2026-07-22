import "server-only";

import { Agent, run, setTracingDisabled, tool } from "@openai/agents";
import { z } from "zod";
import { emit } from "@/lib/bus";
import { CodebaseAnalysis } from "@/lib/agents/schemas-analysis";
import { withReasoningFallback } from "@/lib/agents/model-provider";
import {
  createInstallationTokenForRepo,
  getRepositoryFile,
  listRepositoryTree,
  revokeInstallationToken,
} from "@/lib/github/app";

setTracingDisabled(process.env.OPENAI_AGENTS_ENABLE_TRACING !== "1");

/**
 * Release Commander — pre-incident analysis.
 *
 * Reads a repository through the GitHub Contents API and asks GPT-5.6 where
 * this code will hurt in production. No clone and no container, which is what
 * makes it the one real-repository capability that runs on a hosted instance:
 * nothing is executed, only read.
 *
 * The guardrail is the same one the Investigator uses — a finding whose file
 * was never actually read is rejected rather than shown. Plausible-sounding
 * fabrications are the main failure mode of "AI reviews your code", and an
 * unverifiable finding is worse than no finding because it costs the reader
 * time to disprove.
 */

const MAX_FILES_READ = 14;
const MAX_FILE_BYTES = 60_000;
const ANALYSIS_TIMEOUT_MS = 120_000;

/** Source we can reason about. Excludes lockfiles, builds, vendored code. */
const SOURCE_PATTERN =
  /\.(ts|tsx|js|jsx|mjs|cjs|py|go|rs|rb|php|java|kt|swift|scala|ex|exs|cs|dart|hs|clj|c|cc|cpp|h|hpp)$/i;
const SKIP_PATTERN =
  /(^|\/)(node_modules|vendor|dist|build|target|\.next|__pycache__|\.git|test|tests|spec|__tests__)\//i;

export async function analyzeRepository(input: {
  runId: string;
  installationId: string;
  fullName: string;
  defaultBranch: string;
}) {
  const { runId } = input;
  let token = "";
  const readFiles = new Map<string, string>();

  try {
    token = await createInstallationTokenForRepo(input.installationId, input.fullName);
    emit(runId, "analysis.progress", { text: `Reading ${input.fullName}` });

    const tree = await listRepositoryTree(token, input.fullName, input.defaultBranch);
    const candidates = tree
      .filter((entry) => entry.type === "blob")
      .filter((entry) => SOURCE_PATTERN.test(entry.path) && !SKIP_PATTERN.test(entry.path))
      // Bigger files carry more logic and therefore more risk; a 12-line
      // barrel export is rarely where production breaks.
      .sort((a, b) => (b.size ?? 0) - (a.size ?? 0))
      .slice(0, MAX_FILES_READ);

    if (candidates.length === 0) {
      throw new Error("No analyzable source files found in this repository.");
    }

    emit(runId, "analysis.progress", {
      text: `Selected ${candidates.length} of ${tree.length} files by size and relevance`,
    });

    const readFile = tool({
      name: "read_file",
      description: "Read one source file from the repository. Only files listed in the instructions exist.",
      parameters: z.object({ path: z.string() }),
      execute: async ({ path: filePath }) => {
        if (!candidates.some((c) => c.path === filePath)) {
          return `File not available for analysis: ${filePath}`;
        }
        const cached = readFiles.get(filePath);
        if (cached) return cached;

        const content = (await getRepositoryFile(token, input.fullName, filePath)) ?? "";
        const truncated = content.slice(0, MAX_FILE_BYTES);
        // Line numbers so findings can cite a location the reader can jump to.
        const numbered = truncated
          .split("\n")
          .map((line, i) => `${i + 1}\t${line}`)
          .join("\n");
        readFiles.set(filePath, numbered);
        emit(runId, "analysis.progress", { text: `Read ${filePath}` });
        return numbered;
      },
    });

    const fileList = candidates.map((c) => `- ${c.path} (${c.size ?? 0} bytes)`).join("\n");
    const parsed = await withReasoningFallback(async ({ model }) => {
      const commander = new Agent({
        name: "Release Commander",
        model,
        instructions: `You review a real codebase and report where it will fail in production, before it does.

Read files with read_file. Only report on code you have actually read.

What matters — failures that page someone at 03:00:
- errors swallowed by an empty catch, or logged and continued as if fine
- network and database calls with no timeout
- retries with no backoff or ceiling
- connections, file handles, and listeners that are never released
- read-modify-write races and unguarded shared mutable state
- cache reads that assume the cache is populated
- external input used without validation
- per-item queries inside a loop over a request-sized collection
- a dependency with no fallback when it is unavailable

What does not matter — do not report:
- formatting, naming, or style
- missing tests
- generic "add error handling" with no specific location
- theoretical issues with no plausible production symptom

For every finding: quote the actual code as evidence, state the mechanical
failure mode, and describe what an on-call engineer would SEE — the alert, the
log line, the metric. A finding without a production symptom is a style
opinion; leave it out.

Also record what you considered and ruled out, with the reason. Judgement about
what is *not* a problem is as useful as the list of what is.

Set riskScore by how likely this code is to cause a production incident:
0-20 solid, 21-50 some fragility, 51-75 likely to page someone, 76-100 actively dangerous.`,
        tools: [readFile],
        outputType: CodebaseAnalysis,
      });
      const result = await run(
        commander,
        `Analyze this repository for production fragility.\n\nAvailable files:\n${fileList}`,
        { maxTurns: 24, signal: AbortSignal.timeout(ANALYSIS_TIMEOUT_MS) },
      );
      if (!result.finalOutput) throw new Error("Analysis returned no structured output");
      return CodebaseAnalysis.parse(result.finalOutput);
    }, () => {
      emit(runId, "analysis.progress", { text: "OpenAI is unavailable; continuing with Gemini 3.1 Pro Preview" });
    });

    // Same discipline as the Investigator: a finding pointing at a file that was
    // never read is a fabrication, so it is dropped rather than displayed.
    const verified = parsed.findings.filter((finding) => readFiles.has(finding.file));
    const dropped = parsed.findings.length - verified.length;
    if (dropped > 0) {
      emit(runId, "analysis.progress", {
        text: `Discarded ${dropped} finding(s) citing files that were never read`,
      });
    }

    const analysis = { ...parsed, findings: verified };
    emit(runId, "analysis.ready", { repository: input.fullName, analysis, filesRead: readFiles.size });
    return analysis;
  } finally {
    if (token) await revokeInstallationToken(token).catch(() => undefined);
  }
}
