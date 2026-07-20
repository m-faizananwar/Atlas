import assert from "node:assert/strict";
import test from "node:test";
import {
  repositoryProjectSlug,
  repositoryWorkspaceName,
  repositoryWorkspaceSlug,
} from "@/lib/github/repository-workspace";

test("repository identity produces stable workspace and project names", () => {
  assert.equal(repositoryWorkspaceName("openai/codex"), "openai/codex");
  assert.equal(repositoryWorkspaceSlug("123456789"), "repo-123456789");
  assert.equal(repositoryProjectSlug("Atlas Control Room", "123"), "atlas-control-room");
});

test("repository workspace labels remain within database constraints", () => {
  assert.equal(repositoryWorkspaceName(`owner/${"a".repeat(100)}`).length, 80);
  assert.match(repositoryWorkspaceSlug("repo:id/42"), /^[a-z0-9][a-z0-9-]{2,62}$/);
});
