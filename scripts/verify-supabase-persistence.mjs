#!/usr/bin/env node

import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import process from "node:process";
import { promisify } from "node:util";
import { createClient } from "@supabase/supabase-js";

const exec = promisify(execFile);
const baseUrl = process.argv[2] || process.env.ATLAS_URL || "http://127.0.0.1:3000";
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error("Supabase URL and server-only service-role key are required.");
  process.exit(2);
}

const admin = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const runId = `persistence${Date.now()}`;
const runPublicIds = [runId];

async function queryOne(table, columns, filter, value) {
  const { data, error } = await admin.from(table).select(columns).eq(filter, value).limit(1).maybeSingle();
  if (error) throw error;
  return data;
}

async function waitForPersistedRun() {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    const run = await queryOne("runs", "id,status", "public_id", runId);
    if (run?.id) {
      const memory = await admin
        .from("memories")
        .select("id,incident:incidents!inner(run_id)")
        .eq("incident.run_id", run.id)
        .limit(1)
        .maybeSingle();
      if (!memory.error && memory.data?.id) return run;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("Timed out waiting for Atlas persistence to reach Engineering Memory.");
}

const databaseRunIds = [];
try {
  const runtime = await fetch(`${baseUrl}/api/runtime`).then((response) => response.json());
  assert.equal(runtime.storage, "supabase", "Atlas server must be started with effective Supabase persistence");

  const { stdout, stderr } = await exec(process.execPath, ["scripts/smoke.mjs", baseUrl], {
    cwd: process.cwd(),
    env: { ...process.env, ATLAS_RUN_ID: runId },
    timeout: 240_000,
    maxBuffer: 8 * 1024 * 1024,
  });
  process.stdout.write(stdout);
  process.stderr.write(stderr);

  const run = await waitForPersistedRun();
  const databaseRunId = run.id;
  databaseRunIds.push(databaseRunId);
  assert.equal(run.status, "recovered");

  const { data: incidents, error: incidentError } = await admin
    .from("incidents")
    .select("id,status,root_cause")
    .eq("run_id", databaseRunId);
  if (incidentError) throw incidentError;
  assert.equal(incidents?.length, 1);
  const incident = incidents[0];
  assert.equal(incident.status, "recovered");
  assert.ok(incident.root_cause?.statement);

  const [events, evidence, patches] = await Promise.all([
    admin.from("events").select("id", { count: "exact", head: true }).eq("run_id", databaseRunId),
    admin.from("evidence").select("id", { count: "exact", head: true }).eq("incident_id", incident.id),
    admin.from("patches").select("id,diff").eq("incident_id", incident.id).limit(1).single(),
  ]);
  if (events.error) throw events.error;
  if (evidence.error) throw evidence.error;
  if (patches.error) throw patches.error;
  assert.ok((events.count || 0) >= 30, "complete event stream must persist");
  assert.ok((evidence.count || 0) >= 3, "evidence references must persist");
  assert.ok(patches.data.diff);

  const [verification, postmortem, memory] = await Promise.all([
    queryOne("verifications", "failed_before,passed_after", "patch_id", patches.data.id),
    queryOne("postmortems", "title,markdown", "incident_id", incident.id),
    queryOne("memories", "content,fingerprint,metadata", "incident_id", incident.id),
  ]);
  assert.deepEqual(
    { failedBefore: verification.failed_before, passedAfter: verification.passed_after },
    { failedBefore: true, passedAfter: true },
  );
  assert.match(postmortem.markdown, /explicit human approval/);
  assert.ok(memory.fingerprint);
  assert.equal(memory.metadata.synthetic, true);

  const recallRunId = `recall${Date.now()}`;
  runPublicIds.push(recallRunId);
  const recall = await exec(process.execPath, ["scripts/smoke.mjs", baseUrl], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      ATLAS_RUN_ID: recallRunId,
      ATLAS_EXPECT_MEMORY_RECALL: "true",
    },
    timeout: 240_000,
    maxBuffer: 8 * 1024 * 1024,
  });
  process.stdout.write(recall.stdout);
  process.stderr.write(recall.stderr);
  const recallRun = await queryOne("runs", "id", "public_id", recallRunId);
  if (recallRun?.id) databaseRunIds.push(recallRun.id);

  console.log("PASS Supabase persistence: run → incident → evidence → patch → proof → postmortem → memory → later-run recall");
} finally {
  if (databaseRunIds.length) {
    const { error } = await admin.from("runs").delete().in("id", databaseRunIds);
    if (error) console.error(`Cleanup failed: ${error.code || "delete failed"}`);
  }
  await admin.from("runs").delete().in("public_id", runPublicIds);
}
