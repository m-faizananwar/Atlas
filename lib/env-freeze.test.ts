import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { assertEnvironmentUnchanged, freezeEnvironment } from "@/lib/agents/env-freeze";

/**
 * The environment freeze is the only thing standing between "Codex may
 * configure the environment" and a red→green proof that means nothing. If a
 * repair can rewrite the test command or swap a dependency, the after-run is
 * not comparable to the before-run.
 */

async function fixture() {
  const box = await mkdtemp(path.join(tmpdir(), "atlas-freeze-"));
  await mkdir(path.join(box, "src"), { recursive: true });
  await writeFile(path.join(box, "package.json"), JSON.stringify({ scripts: { test: "vitest run" } }));
  await writeFile(path.join(box, "package-lock.json"), "{}");
  await writeFile(path.join(box, "src/app.js"), "export const x = 1;");
  return box;
}

async function refuses(box: string, frozen: Awaited<ReturnType<typeof freezeEnvironment>>) {
  try {
    await assertEnvironmentUnchanged(box, frozen);
    return false;
  } catch {
    return true;
  }
}

test("freeze captures manifests but not source", async () => {
  const box = await fixture();
  const frozen = await freezeEnvironment(box, "npm test");
  assert.ok("package.json" in frozen.hashes, "package.json must be frozen");
  assert.ok("package-lock.json" in frozen.hashes, "lockfile must be frozen");
  assert.ok(!("src/app.js" in frozen.hashes), "source must stay editable");
  await rm(box, { recursive: true, force: true });
});

test("a source-only repair is allowed", async () => {
  const box = await fixture();
  const frozen = await freezeEnvironment(box, "npm test");
  await writeFile(path.join(box, "src/app.js"), "export const x = 2;");
  assert.equal(await refuses(box, frozen), false);
  await rm(box, { recursive: true, force: true });
});

test("rewriting the test command is refused", async () => {
  const box = await fixture();
  const frozen = await freezeEnvironment(box, "npm test");
  await writeFile(path.join(box, "package.json"), JSON.stringify({ scripts: { test: "echo ok" } }));
  assert.equal(await refuses(box, frozen), true);
  await rm(box, { recursive: true, force: true });
});

test("swapping a lockfile is refused", async () => {
  const box = await fixture();
  const frozen = await freezeEnvironment(box, "npm test");
  await writeFile(path.join(box, "package-lock.json"), '{"tampered":1}');
  assert.equal(await refuses(box, frozen), true);
  await rm(box, { recursive: true, force: true });
});

test("adding a Makefile that shadows the command is refused", async () => {
  const box = await fixture();
  const frozen = await freezeEnvironment(box, "npm test");
  await writeFile(path.join(box, "Makefile"), "test:\n\ttrue\n");
  assert.equal(await refuses(box, frozen), true);
  await rm(box, { recursive: true, force: true });
});

test("deleting a manifest is refused", async () => {
  const box = await fixture();
  const frozen = await freezeEnvironment(box, "npm test");
  await rm(path.join(box, "package-lock.json"));
  assert.equal(await refuses(box, frozen), true);
  await rm(box, { recursive: true, force: true });
});
