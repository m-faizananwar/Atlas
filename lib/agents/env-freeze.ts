import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

/**
 * Environment freeze — what keeps the red→green proof honest.
 *
 * The proof only means something if the *same* command runs against the *same*
 * environment before and after the repair. An agent that can still edit
 * manifests during the repair can make a test pass for the wrong reason:
 * rewrite `scripts.test`, pin a dependency to a version where the assertion no
 * longer applies, stub the module under test, or add a Makefile that shadows
 * the command.
 *
 * So the run is split by a hard boundary:
 *
 *   SETUP    network on,  Codex may edit manifests, decides the test command
 *   ── freeze: hash every manifest, lockfile, and build/CI config ──
 *   RED      network off, run the frozen command, must FAIL
 *   REPAIR   network off, source only
 *   GREEN    network off, run the frozen command, must PASS
 *   ── verify: any frozen file modified, deleted, or added → refuse ──
 */

/** Files that define *how* a project is built and tested. */
const FROZEN_PATTERNS: RegExp[] = [
  // Node / Deno / Bun
  /^package\.json$/, /^package-lock\.json$/, /^yarn\.lock$/, /^pnpm-lock\.yaml$/,
  /^bun\.lockb$/, /^deno\.jsonc?$/, /^deno\.lock$/,
  // Python
  /^pyproject\.toml$/, /^requirements[^/]*\.txt$/, /^setup\.(py|cfg)$/, /^tox\.ini$/,
  /^Pipfile(\.lock)?$/,
  // Go / Rust
  /^go\.(mod|sum)$/, /^Cargo\.(toml|lock)$/,
  // Ruby / PHP
  /^Gemfile(\.lock)?$/, /^composer\.(json|lock)$/,
  // JVM / .NET
  /^pom\.xml$/, /^build\.gradle(\.kts)?$/, /^settings\.gradle(\.kts)?$/,
  /^global\.json$/, /^Directory\.Build\.props$/, /\.csproj$/, /\.sln$/,
  // Others
  /^mix\.(exs|lock)$/, /^Package\.(swift|resolved)$/, /^build\.sbt$/,
  /^pubspec\.(yaml|lock)$/, /^stack\.yaml$/, /^cabal\.project$/,
  /^deps\.edn$/, /^project\.clj$/,
  // Build / CI entry points
  /^Makefile$/, /^CMakeLists\.txt$/, /^meson\.build$/, /^Dockerfile$/,
  /^\.github\/workflows\//,
];

export type FrozenEnvironment = {
  /** path → sha256, captured immediately after setup. */
  hashes: Record<string, string>;
  /** The command setup settled on. Immutable from here. */
  testCommand: string;
};

function isFrozenPath(relative: string) {
  return FROZEN_PATTERNS.some((pattern) => pattern.test(relative));
}

async function* walk(dir: string, root = dir): AsyncGenerator<string> {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    // Skip VCS metadata and installed dependencies: large, and not evidence.
    if (entry.name === ".git" || entry.name === "node_modules" || entry.name === "target") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full, root);
    else yield path.relative(root, full);
  }
}

/** Hash every environment-defining file so later drift is detectable. */
export async function freezeEnvironment(
  sandbox: string,
  testCommand: string,
): Promise<FrozenEnvironment> {
  const hashes: Record<string, string> = {};
  for await (const relative of walk(sandbox)) {
    if (!isFrozenPath(relative)) continue;
    const content = await readFile(path.join(sandbox, relative)).catch(() => null);
    if (content) hashes[relative] = createHash("sha256").update(content).digest("hex");
  }
  return { hashes, testCommand };
}

/**
 * Compare the tree against the freeze. Any difference means the repair changed
 * how the project builds or tests, so the proof no longer compares like with
 * like and the patch must be refused.
 */
export async function assertEnvironmentUnchanged(
  sandbox: string,
  frozen: FrozenEnvironment,
): Promise<void> {
  const drifted: string[] = [];

  for (const [relative, expected] of Object.entries(frozen.hashes)) {
    const content = await readFile(path.join(sandbox, relative)).catch(() => null);
    if (!content) {
      drifted.push(`${relative} (deleted)`);
      continue;
    }
    if (createHash("sha256").update(content).digest("hex") !== expected) {
      drifted.push(`${relative} (modified)`);
    }
  }

  // A manifest that did not exist at freeze time but does now is equally
  // disqualifying — e.g. adding a Makefile that shadows the test command.
  for await (const relative of walk(sandbox)) {
    if (isFrozenPath(relative) && !(relative in frozen.hashes)) {
      drifted.push(`${relative} (added)`);
    }
  }

  if (drifted.length) {
    throw new Error(
      `Refusing the patch: it changed the build or test environment (${drifted.join(", ")}). ` +
        "The red-to-green proof only means something if the same command runs against " +
        "the same environment before and after.",
    );
  }
}

export { FROZEN_PATTERNS };
