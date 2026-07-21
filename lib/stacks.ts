/**
 * Stack registry for ProofPatch.
 *
 * ── On the security boundary ────────────────────────────────────────────────
 * The list of commands below is NOT what makes running a stranger's tests
 * safe. `npm test` executes whatever `scripts.test` contains; `pytest` imports
 * whatever `conftest.py` imports. Execution is arbitrary the moment we run a
 * repository's own suite, whichever command starts it.
 *
 * What actually contains it is the runner: --cap-drop ALL,
 * --security-opt no-new-privileges, --network none during the test and repair
 * steps, pids/cpu/memory caps, a noexec tmpfs, no Atlas secrets in the
 * environment, and a container that is destroyed afterwards.
 *
 * Because the container is the boundary, this registry exists for
 * *predictability*, not safety — it tells the engine which image to use, how
 * to install dependencies, and which paths count as tests. That is why an
 * unrecognised project can still run via `CUSTOM_STACK` without weakening
 * anything: it lands in the same container.
 */

export type StackId =
  | "node" | "deno" | "bun" | "python" | "go" | "rust" | "ruby" | "java"
  | "dotnet" | "php" | "elixir" | "swift" | "scala" | "dart" | "cpp"
  | "haskell" | "clojure" | "custom";

export type Stack = {
  id: StackId;
  label: string;
  /** Root files identifying the stack. First match wins, so order is significant. */
  detect: string[];
  image: string;
  /** Cache mount target. Absolute = container path, relative = under /workspace. */
  dependencyPath: string;
  lockFile?: string;
  /** Dependency install; null when the stack resolves during the test run. */
  install: (hasLock: boolean) => string | null;
  testCommands: string[];
  defaultCommand: string;
  /** Paths a patch may never modify, or the red→green proof is meaningless. */
  testFile: RegExp[];
};

const env = (name: string, fallback: string) => process.env[name] || fallback;

/** Conventions shared across most ecosystems. Also the fallback for unknown stacks. */
export const GENERIC_TEST_PATTERNS: RegExp[] = [
  /(^|\/)(tests?|__tests__|spec|specs|testing)\//i,
  /\.(test|spec)\.[a-z0-9]+$/i,
  /(^|\/)test_[^/]+\.[a-z0-9]+$/i,
  /(^|\/)[^/]+_(test|spec)\.[a-z0-9]+$/i,
  /(^|\/)conftest\.py$/i,
  /(Test|Tests|Spec)\.[a-z0-9]+$/,
];

export const STACKS: Stack[] = [
  {
    id: "node", label: "Node.js", detect: ["package.json"],
    image: env("ATLAS_NODE_RUNNER_IMAGE", "node:22-bookworm-slim"),
    dependencyPath: "node_modules", lockFile: "package-lock.json",
    install: (lock) => lock
      ? "npm ci --ignore-scripts --no-audit --no-fund"
      : "npm install --package-lock=false --ignore-scripts --no-audit --no-fund",
    testCommands: ["npm test", "npm run test", "node --test", "npx vitest run", "npx jest", "npx mocha"],
    defaultCommand: "npm test",
    testFile: [/(^|\/)(tests?|__tests__|spec)\//i, /\.(test|spec)\.[a-z]+$/i],
  },
  {
    id: "bun", label: "Bun", detect: ["bun.lockb", "bunfig.toml"],
    image: env("ATLAS_BUN_RUNNER_IMAGE", "oven/bun:1"),
    dependencyPath: "node_modules", lockFile: "bun.lockb",
    install: () => "bun install --frozen-lockfile --ignore-scripts",
    testCommands: ["bun test"], defaultCommand: "bun test",
    testFile: [/(^|\/)(tests?|__tests__|spec)\//i, /\.(test|spec)\.[a-z]+$/i],
  },
  {
    id: "deno", label: "Deno", detect: ["deno.json", "deno.jsonc"],
    image: env("ATLAS_DENO_RUNNER_IMAGE", "denoland/deno:alpine"),
    dependencyPath: "/deno-dir", lockFile: "deno.lock",
    install: () => "deno cache --reload=false $(find . -name '*.ts' -maxdepth 2 | head -1) || true",
    testCommands: ["deno test -A", "deno test"], defaultCommand: "deno test -A",
    testFile: [/(^|\/)(tests?|spec)\//i, /_test\.[jt]s$/i, /\.test\.[jt]s$/i],
  },
  {
    id: "python", label: "Python", detect: ["pyproject.toml", "requirements.txt", "setup.py", "setup.cfg", "tox.ini"],
    image: env("ATLAS_PYTHON_RUNNER_IMAGE", "python:3.12-slim"),
    dependencyPath: ".venv", lockFile: "requirements.txt",
    install: (lock) => lock
      ? "pip install --no-cache-dir --disable-pip-version-check -r requirements.txt"
      : "pip install --no-cache-dir --disable-pip-version-check -e . || pip install --no-cache-dir .",
    testCommands: ["pytest", "pytest -q", "python -m pytest", "python -m unittest", "tox"],
    defaultCommand: "pytest -q",
    testFile: [/(^|\/)(tests?)\//i, /(^|\/)test_[^/]+\.py$/i, /(^|\/)[^/]+_test\.py$/i, /(^|\/)conftest\.py$/i],
  },
  {
    id: "go", label: "Go", detect: ["go.mod"],
    image: env("ATLAS_GO_RUNNER_IMAGE", "golang:1.23-bookworm"),
    dependencyPath: "/go/pkg/mod", lockFile: "go.sum",
    install: () => "go mod download",
    testCommands: ["go test ./...", "go test -v ./..."], defaultCommand: "go test ./...",
    testFile: [/(^|\/)[^/]+_test\.go$/i],
  },
  {
    id: "rust", label: "Rust", detect: ["Cargo.toml"],
    image: env("ATLAS_RUST_RUNNER_IMAGE", "rust:1.83-slim"),
    dependencyPath: "target", lockFile: "Cargo.lock",
    install: (lock) => (lock ? "cargo fetch --locked" : "cargo fetch"),
    testCommands: ["cargo test", "cargo test --all"], defaultCommand: "cargo test",
    testFile: [/(^|\/)tests\//i],
  },
  {
    id: "ruby", label: "Ruby", detect: ["Gemfile", "Rakefile"],
    image: env("ATLAS_RUBY_RUNNER_IMAGE", "ruby:3.3-slim"),
    dependencyPath: "vendor/bundle", lockFile: "Gemfile.lock",
    install: () => "bundle install --path vendor/bundle --jobs 4",
    testCommands: ["bundle exec rspec", "bundle exec rake test", "rspec", "rake test"],
    defaultCommand: "bundle exec rspec",
    testFile: [/(^|\/)(spec|test)\//i, /_spec\.rb$/i, /_test\.rb$/i],
  },
  {
    id: "java", label: "Java / Kotlin", detect: ["pom.xml", "build.gradle", "build.gradle.kts"],
    image: env("ATLAS_JAVA_RUNNER_IMAGE", "maven:3.9-eclipse-temurin-21"),
    dependencyPath: "/root/.m2",
    install: () => null,
    testCommands: ["mvn -B test", "./gradlew test", "gradle test"], defaultCommand: "mvn -B test",
    testFile: [/(^|\/)src\/test\//i, /(^|\/)(tests?)\//i, /(Test|Tests)\.(java|kt)$/],
  },
  {
    id: "dotnet", label: ".NET / C#", detect: ["global.json", "Directory.Build.props"],
    image: env("ATLAS_DOTNET_RUNNER_IMAGE", "mcr.microsoft.com/dotnet/sdk:8.0"),
    dependencyPath: "/root/.nuget",
    install: () => "dotnet restore",
    testCommands: ["dotnet test", "dotnet test --no-restore"], defaultCommand: "dotnet test",
    testFile: [/(^|\/)(tests?)\//i, /(Test|Tests)\.cs$/, /\.Tests?\//i],
  },
  {
    id: "php", label: "PHP", detect: ["composer.json"],
    image: env("ATLAS_PHP_RUNNER_IMAGE", "composer:2"),
    dependencyPath: "vendor", lockFile: "composer.lock",
    install: (lock) => lock
      ? "composer install --no-interaction --no-scripts --prefer-dist"
      : "composer update --no-interaction --no-scripts --prefer-dist",
    testCommands: ["vendor/bin/phpunit", "composer test", "./vendor/bin/pest"],
    defaultCommand: "vendor/bin/phpunit",
    testFile: [/(^|\/)(tests?)\//i, /Test\.php$/],
  },
  {
    id: "elixir", label: "Elixir", detect: ["mix.exs"],
    image: env("ATLAS_ELIXIR_RUNNER_IMAGE", "elixir:1.17-slim"),
    dependencyPath: "deps", lockFile: "mix.lock",
    install: () => "mix local.hex --force && mix local.rebar --force && mix deps.get",
    testCommands: ["mix test"], defaultCommand: "mix test",
    testFile: [/(^|\/)test\//i, /_test\.exs?$/i],
  },
  {
    id: "swift", label: "Swift", detect: ["Package.swift"],
    image: env("ATLAS_SWIFT_RUNNER_IMAGE", "swift:5.10-slim"),
    dependencyPath: ".build", lockFile: "Package.resolved",
    install: () => "swift package resolve",
    testCommands: ["swift test"], defaultCommand: "swift test",
    testFile: [/(^|\/)Tests\//i, /Tests?\.swift$/],
  },
  {
    id: "scala", label: "Scala", detect: ["build.sbt"],
    image: env("ATLAS_SCALA_RUNNER_IMAGE", "sbtscala/scala-sbt:eclipse-temurin-21.0.4_7_1.10.2_3.5.1"),
    dependencyPath: "/root/.ivy2",
    install: () => "sbt update",
    testCommands: ["sbt test"], defaultCommand: "sbt test",
    testFile: [/(^|\/)src\/test\//i, /(Spec|Test)\.scala$/],
  },
  {
    id: "dart", label: "Dart / Flutter", detect: ["pubspec.yaml"],
    image: env("ATLAS_DART_RUNNER_IMAGE", "dart:stable"),
    dependencyPath: ".dart_tool", lockFile: "pubspec.lock",
    install: () => "dart pub get",
    testCommands: ["dart test", "flutter test"], defaultCommand: "dart test",
    testFile: [/(^|\/)test\//i, /_test\.dart$/i],
  },
  {
    id: "cpp", label: "C / C++", detect: ["CMakeLists.txt", "Makefile", "meson.build"],
    image: env("ATLAS_CPP_RUNNER_IMAGE", "gcc:14"),
    dependencyPath: "build",
    install: () => "cmake -S . -B build 2>/dev/null || true",
    testCommands: ["ctest --test-dir build --output-on-failure", "make test", "make check"],
    defaultCommand: "make test",
    testFile: [/(^|\/)(tests?)\//i, /_test\.(c|cc|cpp|cxx|h|hpp)$/i, /(^|\/)test_[^/]+\.(c|cc|cpp)$/i],
  },
  {
    id: "haskell", label: "Haskell", detect: ["stack.yaml", "cabal.project"],
    image: env("ATLAS_HASKELL_RUNNER_IMAGE", "haskell:9.6-slim"),
    dependencyPath: ".stack-work",
    install: () => "stack setup --no-terminal || cabal update",
    testCommands: ["stack test", "cabal test"], defaultCommand: "stack test",
    testFile: [/(^|\/)(tests?|spec)\//i, /Spec\.hs$/],
  },
  {
    id: "clojure", label: "Clojure", detect: ["deps.edn", "project.clj"],
    image: env("ATLAS_CLOJURE_RUNNER_IMAGE", "clojure:temurin-21-tools-deps"),
    dependencyPath: "/root/.m2",
    install: () => "clojure -P 2>/dev/null || lein deps",
    testCommands: ["clojure -M:test", "lein test"], defaultCommand: "lein test",
    testFile: [/(^|\/)test\//i, /_test\.cljc?$/i],
  },
];

/**
 * Escape hatch for anything not listed above. The operator supplies the test
 * command and picks a runner image; it executes in the identical container, so
 * the isolation guarantees are unchanged. Test-file protection falls back to
 * the generic conventions.
 */
export const CUSTOM_STACK: Stack = {
  id: "custom",
  label: "Custom",
  detect: [],
  image: env("ATLAS_CUSTOM_RUNNER_IMAGE", "buildpack-deps:bookworm"),
  dependencyPath: ".atlas-cache",
  install: () => null,
  testCommands: [],
  defaultCommand: "",
  testFile: GENERIC_TEST_PATTERNS,
};

/** Images offered for a custom run. Curated so an arbitrary image cannot be pulled. */
export const CUSTOM_IMAGES: { id: string; label: string; image: string }[] = [
  { id: "generic", label: "Generic (buildpack-deps)", image: CUSTOM_STACK.image },
  ...STACKS.map((stack) => ({ id: String(stack.id), label: stack.label, image: stack.image })),
  { id: "alpine", label: "Alpine (minimal)", image: "alpine:3.20" },
];

export const ALL_STACKS: Stack[] = [...STACKS, CUSTOM_STACK];
export const ALL_TEST_COMMANDS: string[] = STACKS.flatMap((s) => s.testCommands);

export function stackById(id: string): Stack | undefined {
  return ALL_STACKS.find((s) => s.id === id);
}

/** Which stack owns a command. Undefined means it must run as a custom stack. */
export function stackForCommand(command: string): Stack | undefined {
  const exact = STACKS.find((s) => s.testCommands.includes(command));
  if (exact) return exact;

  // Recognise a JavaScript command by its launcher, not an exact string. The
  // curated testCommands list can never enumerate every script a project might
  // run — `pnpm build`, `yarn test:ci`, `npm run e2e` — and a JS command that
  // is not matched here falls through to the generic buildpack-deps image,
  // which has no Node, so pnpm/yarn are simply absent. Matching the launcher
  // routes all of them to the Node runner where corepack can provide the
  // package manager.
  const first = command.trim().split(/\s+/)[0];
  if (["pnpm", "yarn", "npm", "npx", "node"].includes(first)) {
    return STACKS.find((s) => s.id === "node");
  }
  if (first === "bun" || first === "bunx") {
    return STACKS.find((s) => s.id === "bun");
  }
  return undefined;
}

/**
 * A path any ecosystem would call a test. With a known stack, use its
 * conventions; otherwise fall back to the generic set, which is deliberately
 * broad — over-refusing a patch is safe, under-refusing breaks the proof.
 */
export function isTestPath(filePath: string, stack?: Stack): boolean {
  const patterns = stack && stack.testFile.length ? stack.testFile : GENERIC_TEST_PATTERNS;
  return patterns.some((pattern) => pattern.test(filePath));
}

/** Reject shell metacharacters that would chain a second command. */
export function isSafeCustomCommand(command: string): boolean {
  if (!command.trim() || command.length > 200) return false;
  return !/[;&|`$><\n\r\\]|\$\(/.test(command);
}
