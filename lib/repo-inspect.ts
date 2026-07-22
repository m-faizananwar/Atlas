import "server-only";

import { createInstallationTokenForRepo, getRepositoryFile, revokeInstallationToken } from "@/lib/github/app";
import { CUSTOM_IMAGES, STACKS, type Stack, type StackId } from "@/lib/stacks";

/**
 * Inspect a connected repository well enough to tell the operator, *before*
 * they run anything, which stack it is and which test command Atlas should
 * use. Reads a handful of root files through the Contents API — no clone, no
 * execution.
 */

export type RepoInspection = {
  fullName: string;
  stackId: StackId | null;
  stackLabel: string | null;
  /** The project's own declared test command, verbatim, when we can read one. */
  declaredTestScript: string | null;
  /** A command from the stack's allowlist that Atlas can actually run. */
  suggestedCommand: string | null;
  /** Commands valid for the detected stack (all of them if undetected). */
  availableCommands: string[];
  hasLockfile: boolean;
  /** Runner images offered when the operator supplies their own command. */
  customImages: { id: string; label: string; image: string }[];
  /** True when this repository must (or may) run with a custom command. */
  supportsCustom: boolean;
  /** Non-empty means ProofPatch will refuse this repository. */
  blockers: string[];
  notes: string[];
};

/** Node's `scripts.test` can wrap any runner; map it onto a command we allow. */
function nodeCommandFor(script: string | null): string {
  if (!script) return "npm test";
  const s = script.toLowerCase();
  if (/(vitest|jest|mocha|tap|ava|uvu|node --test|node:test)/.test(s)) return "npm test";
  return "npm test";
}

async function detectStack(
  token: string,
  fullName: string,
): Promise<{ stack: Stack; marker: string } | null> {
  for (const stack of STACKS) {
    for (const marker of stack.detect) {
      // Glob markers (e.g. "*.gemspec") cannot be fetched by name; the
      // non-glob markers for those stacks are sufficient for detection.
      if (marker.includes("*")) continue;
      if ((await getRepositoryFile(token, fullName, marker)) !== null) {
        return { stack, marker };
      }
    }
  }
  return null;
}

export async function inspectRepository(input: {
  installationId: string;
  fullName: string;
}): Promise<RepoInspection> {
  let token = "";
  const notes: string[] = [];

  const unsupported = (blockers: string[]): RepoInspection => ({
    fullName: input.fullName,
    stackId: null,
    stackLabel: null,
    declaredTestScript: null,
    suggestedCommand: null,
    availableCommands: [],
    customImages: CUSTOM_IMAGES,
    supportsCustom: true,
    hasLockfile: false,
    blockers,
    notes,
  });

  try {
    token = await createInstallationTokenForRepo(input.installationId, input.fullName);

    const detected = await detectStack(token, input.fullName);
    if (!detected) {
      // Not a blocker any more: an unrecognised project can still run as a
      // custom stack, in the same container, with an operator-chosen command.
      notes.push(
        `No known project file found. Atlas checked for ${STACKS.length} stacks; ` +
          "you can still run this repository by supplying its test command below.",
      );
      return {
        fullName: input.fullName,
        stackId: null,
        stackLabel: null,
        declaredTestScript: null,
        suggestedCommand: null,
        availableCommands: [],
        customImages: CUSTOM_IMAGES,
        supportsCustom: true,
        hasLockfile: false,
        blockers: [],
        notes,
      };
    }

    const { stack, marker } = detected;
    const blockers: string[] = [];
    let declaredTestScript: string | null = null;
    let suggestedCommand: string = stack.defaultCommand;

    // Node is the one stack that declares its test command in a file we can
    // read, so it gets a real detection rather than a convention-based guess.
    if (stack.id === "node") {
      const packageJson = await getRepositoryFile(token, input.fullName, "package.json");
      try {
        const parsed = JSON.parse(packageJson ?? "{}") as { scripts?: Record<string, string> };
        declaredTestScript = parsed.scripts?.test ?? null;
      } catch {
        notes.push("package.json could not be parsed; using the default command.");
      }
      if (!declaredTestScript) {
        notes.push('No "test" script declared in package.json.');
      } else if (/no test specified/i.test(declaredTestScript)) {
        blockers.push(
          'The "test" script is npm\'s placeholder ("no test specified"). There is no test for Atlas to reproduce.',
        );
      }
      suggestedCommand = nodeCommandFor(declaredTestScript);
    } else {
      notes.push(`Detected ${stack.label} from ${marker}. Using the conventional test command.`);
    }

    const hasLockfile = stack.lockFile
      ? (await getRepositoryFile(token, input.fullName, stack.lockFile)) !== null
      : false;
    if (stack.lockFile && !hasLockfile) {
      notes.push(`No ${stack.lockFile} — dependencies install unpinned, which is slower and less reproducible.`);
    }

    return {
      fullName: input.fullName,
      stackId: stack.id,
      stackLabel: stack.label,
      declaredTestScript,
      suggestedCommand,
      availableCommands: stack.testCommands,
      customImages: CUSTOM_IMAGES,
      supportsCustom: true,
      hasLockfile,
      blockers,
      notes,
    };
  } catch (error) {
    return unsupported([error instanceof Error ? error.message : "Could not inspect this repository."]);
  } finally {
    if (token) await revokeInstallationToken(token).catch(() => undefined);
  }
}
