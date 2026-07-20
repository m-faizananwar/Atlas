import "server-only";

import { createInstallationToken, getRepositoryFile, revokeInstallationToken } from "@/lib/github/app";

/**
 * Inspect a connected repository well enough to tell the operator, *before*
 * they run anything, whether Atlas can work with it — and which test command
 * the project actually uses.
 *
 * Reads two files through the Contents API. No clone, no execution.
 */

/** Commands ProofPatch is allowed to run. Keep in sync with lib/repo-proofpatch.ts. */
const SUPPORTED_COMMANDS = [
  "npm test",
  "npm run test",
  "node --test",
  "npx vitest run",
  "npx jest",
] as const;

export type RepoInspection = {
  fullName: string;
  isNode: boolean;
  /** The project's own `scripts.test`, verbatim, when present. */
  declaredTestScript: string | null;
  /** A supported command Atlas can actually run, or null if none fits. */
  suggestedCommand: string | null;
  hasLockfile: boolean;
  /** Blocking reasons — non-empty means ProofPatch will refuse this repo. */
  blockers: string[];
  /** Non-blocking things worth knowing before a run. */
  notes: string[];
};

/**
 * Map a project's declared test script onto a command from the allowlist.
 * `npm test` runs whatever `scripts.test` contains, so if the script merely
 * wraps a supported runner we can still run it through npm.
 */
function mapToSupportedCommand(script: string | null): string | null {
  if (!script) return null;
  const s = script.toLowerCase();

  // Runners npm can wrap safely.
  const wrappable = ["vitest", "jest", "node --test", "node:test", "mocha", "tap", "ava", "uvu"];
  if (wrappable.some((runner) => s.includes(runner))) return "npm test";

  // Direct matches.
  if (s.includes("vitest")) return "npx vitest run";
  if (s.includes("jest")) return "npx jest";
  if (s.includes("node --test")) return "node --test";

  // A test script exists but we cannot vouch for what it does; npm test still
  // executes it, which is what the user asked for.
  return "npm test";
}

export async function inspectRepository(input: {
  installationId: string;
  fullName: string;
}): Promise<RepoInspection> {
  let token = "";
  const blockers: string[] = [];
  const notes: string[] = [];

  try {
    token = await createInstallationToken(input.installationId);

    const packageJson = await getRepositoryFile(token, input.fullName, "package.json");
    if (!packageJson) {
      return {
        fullName: input.fullName,
        isNode: false,
        declaredTestScript: null,
        suggestedCommand: null,
        hasLockfile: false,
        blockers: [
          "No package.json at the repository root. Atlas currently supports Node.js projects only.",
        ],
        notes: [],
      };
    }

    let declaredTestScript: string | null = null;
    try {
      const parsed = JSON.parse(packageJson) as { scripts?: Record<string, string> };
      declaredTestScript = parsed.scripts?.test ?? null;
    } catch {
      notes.push("package.json could not be parsed; falling back to the default command.");
    }

    if (!declaredTestScript) {
      notes.push('No "test" script declared. Atlas will still try the command you select.');
    } else if (/no test specified/i.test(declaredTestScript)) {
      blockers.push(
        'The "test" script is npm\'s placeholder ("no test specified"). There is no test for Atlas to reproduce.',
      );
    }

    const hasLockfile = (await getRepositoryFile(token, input.fullName, "package-lock.json")) !== null;
    if (!hasLockfile) {
      notes.push("No package-lock.json — dependencies install unpinned, which is slower and less reproducible.");
    }

    return {
      fullName: input.fullName,
      isNode: true,
      declaredTestScript,
      suggestedCommand: mapToSupportedCommand(declaredTestScript),
      hasLockfile,
      blockers,
      notes,
    };
  } catch (error) {
    return {
      fullName: input.fullName,
      isNode: false,
      declaredTestScript: null,
      suggestedCommand: null,
      hasLockfile: false,
      blockers: [error instanceof Error ? error.message : "Could not inspect this repository."],
      notes: [],
    };
  } finally {
    if (token) await revokeInstallationToken(token).catch(() => undefined);
  }
}

export { SUPPORTED_COMMANDS };
