#!/usr/bin/env node

import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const exec = promisify(execFile);
const root = process.cwd();
const fixture = path.join(root, "fixtures", "checkout-service");
const sandbox = await mkdtemp(path.join(tmpdir(), "atlas-runner-smoke-"));
const image = process.env.ATLAS_NODE_RUNNER_IMAGE || "node:22-bookworm-slim";
const canary = "ATLAS_SECRET_CANARY_DO_NOT_EXPOSE";

async function container(command) {
  try {
    const { stdout, stderr } = await exec("docker", [
      "run", "--rm",
      "--cpus", "1", "--memory", "1024m", "--pids-limit", "256",
      "--cap-drop", "ALL", "--security-opt", "no-new-privileges",
      "--network", "none",
      "--tmpfs", "/tmp:rw,noexec,nosuid,size=256m",
      "-e", "CI=1", "-e", "NO_COLOR=1", "-e", "HOME=/tmp/atlas-home",
      "-v", `${sandbox}:/workspace`, "-w", "/workspace",
      image, "sh", "-lc", command,
    ], {
      timeout: 120_000,
      maxBuffer: 8 * 1024 * 1024,
      env: { ...process.env, ATLAS_SECRET_CANARY: canary },
    });
    return { ok: true, output: `${stdout}${stderr}` };
  } catch (error) {
    return {
      ok: false,
      output: `${error.stdout || ""}${error.stderr || ""}${error.message || ""}`,
    };
  }
}

try {
  await cp(fixture, sandbox, { recursive: true });

  const boundary = await container(
    "test -z \"$ATLAS_SECRET_CANARY\" && " +
    "node -e \"fetch('https://example.com').then(()=>process.exit(9)).catch(()=>process.exit(0))\"",
  );
  assert.equal(
    boundary.ok,
    true,
    `container must receive neither parent secrets nor outbound network:\n${boundary.output}`,
  );
  assert.equal(boundary.output.includes(canary), false, "canary must never appear in output");

  const before = await container("node --test");
  assert.equal(before.ok, false, "fixture must fail before repair");

  const sourcePath = path.join(sandbox, "src", "cache.js");
  const source = await readFile(sourcePath, "utf8");
  const repaired = source.replace(
    "return cache.get(`checkout:v2:${id}`);",
    "return cache.get(`checkout:v2:${id}`) ?? cache.get(`checkout:${id}`);",
  );
  assert.notEqual(repaired, source, "fixture repair must change source");
  await writeFile(sourcePath, repaired, "utf8");

  const after = await container("node --test");
  assert.equal(after.ok, true, `fixture must pass after repair:\n${after.output}`);

  console.log("PASS ProofPatch container: secret-free, networkless, red → green");
} finally {
  await rm(sandbox, { recursive: true, force: true });
}
