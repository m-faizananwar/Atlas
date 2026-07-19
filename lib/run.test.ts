import assert from "node:assert/strict";
import test from "node:test";

import { missingRunIdResponse, runIdFromRequest } from "./run";

test("accepts a safe query run ID", () => {
  assert.equal(runIdFromRequest(new Request("https://atlas.example/api/stream?run=judge_01")), "judge_01");
});

test("accepts a safe run ID header for non-EventSource clients", () => {
  const request = new Request("https://atlas.example/api/deploy", {
    headers: { "x-atlas-run-id": "smoke-123" },
  });
  assert.equal(runIdFromRequest(request), "smoke-123");
});

test("rejects missing or unsafe run IDs instead of sharing a default run", async () => {
  assert.equal(runIdFromRequest(new Request("https://atlas.example/api/stream")), null);
  assert.equal(runIdFromRequest(new Request("https://atlas.example/api/stream?run=../shared")), null);

  const response = missingRunIdResponse();
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    ok: false,
    error: "A valid Atlas run ID is required.",
  });
});
