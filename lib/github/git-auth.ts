const GITHUB_REPOSITORY = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

export const GIT_ASKPASS_SCRIPT = `#!/usr/bin/env node
const prompt = process.argv[2] || "";
const value = /username/i.test(prompt)
  ? "x-access-token"
  : (process.env.ATLAS_GITHUB_TOKEN || "");
process.stdout.write(value + "\\n");
`;

export function githubRepositoryUrl(fullName: string) {
  if (!GITHUB_REPOSITORY.test(fullName)) {
    throw new Error("Invalid GitHub repository identifier.");
  }
  return `https://github.com/${fullName}.git`;
}

export function hardenedGitArguments(args: string[]) {
  return ["-c", "core.hooksPath=/dev/null", ...args];
}

export function gitCredentialEnvironment(input: {
  token: string;
  askPassPath: string;
  home: string;
  path?: string;
}) {
  return {
    PATH: input.path || "/usr/local/bin:/usr/bin:/bin",
    HOME: input.home,
    NODE_ENV: "production" as const,
    LANG: "C.UTF-8",
    LC_ALL: "C.UTF-8",
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_TERMINAL_PROMPT: "0",
    GIT_ASKPASS: input.askPassPath,
    ATLAS_GITHUB_TOKEN: input.token,
  };
}
