import assert from "node:assert/strict";
import test from "node:test";

import type { AtlasEvent } from "./events";
import { evidenceRows, incidentFingerprint, postmortemMarkdown } from "./storage/projection";

test("persistence projection deduplicates and validates evidence references", () => {
  const event: AtlasEvent = {
    id: "run-1",
    seq: 1,
    type: "timeline.updated",
    ts: Date.now(),
    payload: {
      rootCause: {
        statement: "Cold cache namespace",
        confidence: 92,
        evidenceRefs: [
          { id: "commit-1", source: "commit", classification: "observed", label: "diff", locator: "abc:file" },
        ],
      },
      timeline: [
        { evidenceRefs: [
          { id: "commit-1", source: "commit", classification: "observed", label: "diff", locator: "abc:file" },
          { id: "bad", source: "untrusted", classification: "observed" },
        ] },
      ],
    },
  };

  assert.deepEqual(evidenceRows(event).map((row) => row.evidence_key), ["commit-1"]);
});

test("memory projection creates stable fingerprints and evidence-grounded markdown", () => {
  const rootCause = { statement: "Cold V2 cache namespace caused synchronous reads", confidence: 92 };
  assert.equal(
    incidentFingerprint({ rootCause }),
    "cold-v2-cache-namespace-caused-synchronous-reads",
  );
  const markdown = postmortemMarkdown({
    title: "Cache rollout incident",
    incidentId: "INC-1",
    rootCause,
    recoveredAt: "2026-07-20T00:00:00.000Z",
  });
  assert.match(markdown, /Cold V2 cache namespace/);
  assert.match(markdown, /explicit human approval/);
});

test("memory fingerprint survives model paraphrasing when the evidence is the same", () => {
  const evidenceRefs = [
    { id: "metric-1", source: "metric_window", locator: "checkout@window" },
    { id: "commit-1", source: "commit", locator: "abc:src/cache.ts" },
  ];
  const first = incidentFingerprint({ rootCause: { statement: "A cold cache caused database pressure", evidenceRefs } });
  const second = incidentFingerprint({
    rootCause: {
      statement: "Database load increased because the new namespace was cold",
      evidenceRefs: [...evidenceRefs].reverse(),
    },
  });
  assert.equal(first, second);
});
