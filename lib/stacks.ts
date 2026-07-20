/**
 * Language stacks ProofPatch can reproduce and repair.
 *
 * The hard parts of ProofPatch — container isolation, the red→green proof
 * gate, the refuse-if-tests-were-edited guard, Codex, the PR — are all
 * language-agnostic. Only four things differ per stack, so each one declares
 * them here and the engine stays generic:
 *
 *   detect        which root files identify the stack
 *   image         the container image its tests run in
 *   install       how dependencies are installed (offline-safe, no lifecycle scripts)
 *   testCommands  the exact commands we are willing to execute
 *   testFile      which paths count as "a test" and may never be patched
 *
 * Adding a stack is adding one entry. Nothing in the engine changes.
 */

export type StackId = "node" | "python" | "go" | "rust" | "ruby" | "java";

export type Stack = {
  id: StackId;
  label: string;
  /** Any of these at the repository root identifies the stack. Order matters: first match wins. */
  detect: string[];
  image: string;
  /** Cache mount target inside the container, so repeat runs are not re-downloading the world. */
  dependencyPath: string;
  /**
   * Dependency install. `lockFile` present → the reproducible variant.
   * Returns null when the stack needs no separate install step.
   */
  install: (hasLock: boolean) => string | null;
  lockFile?: string;
  /** Commands we will run. Anything outside this list is refused. */
  testCommands: string[];
  /** Sensible default when the project does not declare one. */
  defaultCommand: string;
  /** A path matching any of these is a test file and must never be modified by a patch. */
  testFile: RegExp[];
};

/** Shared across stacks: a directory literally named tests/spec at any depth. */
const TEST_DIR = /(^|\/)(tests?|__tests__|spec|specs)\//i;

export const STACKS: Stack[] = [
  {
    id: "node",
    label: "Node.js",
    detect: ["package.json"],
    image: process.env.ATLAS_NODE_RUNNER_IMAGE || "node:22-bookworm-slim",
    dependencyPath: "node_modules",
    lockFile: "package-lock.json",
    install: (hasLock) =>
      hasLock
        ? "npm ci --ignore-scripts --no-audit --no-fund"
        : "npm install --package-lock=false --ignore-scripts --no-audit --no-fund",
    testCommands: ["npm test", "npm run test", "node --test", "npx vitest run", "npx jest"],
    defaultCommand: "npm test",
    testFile: [TEST_DIR, /\.(test|spec)\.[a-z]+$/i],
  },
  {
    id: "python",
    label: "Python",
    detect: ["pyproject.toml", "requirements.txt", "setup.py", "setup.cfg"],
    image: process.env.ATLAS_PYTHON_RUNNER_IMAGE || "python:3.12-slim",
    dependencyPath: ".venv",
    lockFile: "requirements.txt",
    install: (hasLock) =>
      hasLock
        ? "pip install --no-cache-dir --disable-pip-version-check -r requirements.txt"
        : "pip install --no-cache-dir --disable-pip-version-check -e . || pip install --no-cache-dir .",
    testCommands: ["pytest", "pytest -q", "python -m pytest", "python -m unittest"],
    defaultCommand: "pytest -q",
    // Python convention: test_*.py and *_test.py, plus conftest.
    testFile: [TEST_DIR, /(^|\/)test_[^/]+\.py$/i, /(^|\/)[^/]+_test\.py$/i, /(^|\/)conftest\.py$/i],
  },
  {
    id: "go",
    label: "Go",
    detect: ["go.mod"],
    image: process.env.ATLAS_GO_RUNNER_IMAGE || "golang:1.23-bookworm",
    dependencyPath: "/go/pkg/mod",
    lockFile: "go.sum",
    install: () => "go mod download",
    testCommands: ["go test ./...", "go test -v ./..."],
    defaultCommand: "go test ./...",
    // Go's rule is unambiguous: anything ending _test.go.
    testFile: [/(^|\/)[^/]+_test\.go$/i],
  },
  {
    id: "rust",
    label: "Rust",
    detect: ["Cargo.toml"],
    image: process.env.ATLAS_RUST_RUNNER_IMAGE || "rust:1.83-slim",
    dependencyPath: "target",
    lockFile: "Cargo.lock",
    install: (hasLock) => (hasLock ? "cargo fetch --locked" : "cargo fetch"),
    testCommands: ["cargo test", "cargo test --all"],
    defaultCommand: "cargo test",
    // Rust integration tests live in tests/; unit tests live inline in src/,
    // so inline #[test] blocks are covered by the diff review, not this guard.
    testFile: [/(^|\/)tests\//i],
  },
  {
    id: "ruby",
    label: "Ruby",
    detect: ["Gemfile", "*.gemspec"],
    image: process.env.ATLAS_RUBY_RUNNER_IMAGE || "ruby:3.3-slim",
    dependencyPath: "vendor/bundle",
    lockFile: "Gemfile.lock",
    install: (hasLock) =>
      hasLock
        ? "bundle install --path vendor/bundle --jobs 4"
        : "bundle install --path vendor/bundle --jobs 4 --no-deployment",
    testCommands: ["bundle exec rspec", "bundle exec rake test", "rspec"],
    defaultCommand: "bundle exec rspec",
    testFile: [TEST_DIR, /_spec\.rb$/i, /_test\.rb$/i],
  },
  {
    id: "java",
    label: "Java / Kotlin",
    detect: ["pom.xml", "build.gradle", "build.gradle.kts"],
    image: process.env.ATLAS_JAVA_RUNNER_IMAGE || "maven:3.9-eclipse-temurin-21",
    dependencyPath: "/root/.m2",
    install: () => null, // Maven and Gradle resolve during the test run.
    testCommands: ["mvn -B test", "./gradlew test", "gradle test"],
    defaultCommand: "mvn -B test",
    testFile: [/(^|\/)src\/test\//i, TEST_DIR, /Test\.(java|kt)$/],
  },
];

export const ALL_TEST_COMMANDS: string[] = STACKS.flatMap((s) => s.testCommands);

export function stackById(id: StackId): Stack | undefined {
  return STACKS.find((s) => s.id === id);
}

/** Resolve the stack that owns a command, so the engine knows which image to use. */
export function stackForCommand(command: string): Stack | undefined {
  return STACKS.find((s) => s.testCommands.includes(command));
}

/** A path that any stack would consider a test file. Used to refuse gamed patches. */
export function isTestPath(filePath: string, stack?: Stack): boolean {
  const patterns = stack ? stack.testFile : STACKS.flatMap((s) => s.testFile);
  return patterns.some((pattern) => pattern.test(filePath));
}
