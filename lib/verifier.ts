import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const exec = promisify(execFile);
const FIXTURE = path.join(process.cwd(), "fixtures", "checkout-service");
const BUG = "return cache.get(`checkout:v2:${id}`);";
const FIX = "return cache.get(`checkout:v2:${id}`) ?? cache.get(`checkout:${id}`);";

export async function runFixtureTest(cwd: string) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  try {
    const { stdout, stderr } = await exec(process.execPath, ["--test", "test/cache.test.js"], { cwd, env });
    return { ok: true, output: `${stdout}${stderr}`.trim() };
  } catch (error) {
    const failure = error as { stdout?: string; stderr?: string };
    return { ok: false, output: `${failure.stdout ?? ""}${failure.stderr ?? ""}`.trim() };
  }
}

export async function verifyCandidatePatch() {
  const sandbox = await mkdtemp(path.join(tmpdir(), "atlas-proofpatch-"));
  try {
    await cp(FIXTURE, sandbox, { recursive: true });
    const before = await runFixtureTest(sandbox);
    const sourcePath = path.join(sandbox, "src", "cache.js");
    const source = await readFile(sourcePath, "utf8");
    if (!source.includes(BUG)) throw new Error("Fixture no longer contains the expected cache namespace bug.");
    await writeFile(sourcePath, source.replace(BUG, FIX));
    const after = await runFixtureTest(sandbox);
    return { failedBefore: !before.ok, passedAfter: after.ok, before: before.output, after: after.output };
  } finally {
    await rm(sandbox, { recursive: true, force: true });
  }
}

export async function createFixtureSandbox(prefix = "atlas-proofpatch-") {
  const sandbox = await mkdtemp(path.join(tmpdir(), prefix));
  await cp(FIXTURE, sandbox, { recursive: true });
  return sandbox;
}

export async function removeFixtureSandbox(sandbox: string) {
  await rm(sandbox, { recursive: true, force: true });
}
