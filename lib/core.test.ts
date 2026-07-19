import assert from "node:assert/strict";
import test from "node:test";
import { canRecover, emit, history, resetBus } from "@/lib/bus";
import { replayRecording } from "@/lib/recording";
import { InvestigationResult } from "@/lib/agents/schemas";
import { verifyCandidatePatch } from "@/lib/verifier";

test("recorded investigation validates and every causal claim resolves to evidence", async () => {
  const runId = `recording-${crypto.randomUUID()}`;
  try {
    await replayRecording(runId, "investigator");
    const timeline = history(runId).find((event) => event.type === "timeline.updated");
    assert.ok(timeline);
    const parsed = InvestigationResult.parse(timeline.payload);
    assert.ok(parsed.timeline.every((node) => node.evidenceRefs.length > 0));
    assert.ok(parsed.rootCause.evidenceRefs.length > 0);
  } finally {
    resetBus(runId);
  }
});

test("recovery remains locked until proof and cannot run twice", () => {
  const runId = `proof-${crypto.randomUUID()}`;
  try {
    assert.equal(canRecover(runId).allowed, false);
    emit(runId, "verify.result", { passed: true });
    assert.equal(canRecover(runId).allowed, false);
    emit(runId, "patch.ready", { source: "replay" });
    assert.equal(canRecover(runId).allowed, true);
    emit(runId, "scenario.recovered");
    assert.equal(canRecover(runId).allowed, false);
  } finally {
    resetBus(runId);
  }
});

test("the controlled fixture proves the candidate red to green", async () => {
  const result = await verifyCandidatePatch();
  assert.equal(result.failedBefore, true);
  assert.equal(result.passedAfter, true);
});
