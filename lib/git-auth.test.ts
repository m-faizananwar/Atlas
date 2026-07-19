import assert from "node:assert/strict";
import test from "node:test";

import {
  GIT_ASKPASS_SCRIPT,
  gitCredentialEnvironment,
  hardenedGitArguments,
  githubRepositoryUrl,
} from "./github/git-auth";

test("GitHub repository URLs never contain credentials", () => {
  const token = "installation-token-must-not-enter-argv";
  const url = githubRepositoryUrl("openai/codex");
  assert.equal(url, "https://github.com/openai/codex.git");
  assert.equal(url.includes(token), false);
  assert.throws(() => githubRepositoryUrl("openai/codex?x=token"));
});

test("Git credentials use askpass environment instead of command arguments", () => {
  const token = "installation-token-must-not-enter-argv";
  const env = gitCredentialEnvironment({
    token,
    askPassPath: "/tmp/atlas-askpass",
    home: "/tmp/atlas-home",
  });

  assert.equal(env.ATLAS_GITHUB_TOKEN, token);
  assert.equal(env.GIT_TERMINAL_PROMPT, "0");
  assert.equal(GIT_ASKPASS_SCRIPT.includes(token), false);
  assert.deepEqual(
    hardenedGitArguments(["push", "origin", "atlas/proofpatch"]),
    ["-c", "core.hooksPath=/dev/null", "push", "origin", "atlas/proofpatch"],
  );
});
