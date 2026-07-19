import assert from "node:assert/strict";
import test from "node:test";

import { rejectCrossOriginMutation } from "./http-security";

test("same-origin browser mutations are accepted", () => {
  const request = new Request("https://atlas.example/api/deploy", {
    method: "POST",
    headers: { origin: "https://atlas.example", "sec-fetch-site": "same-origin" },
  });

  assert.equal(rejectCrossOriginMutation(request), null);
});

test("cross-origin browser mutations are rejected", async () => {
  const request = new Request("https://atlas.example/api/deploy", {
    method: "POST",
    headers: { origin: "https://hostile.example" },
  });

  const response = rejectCrossOriginMutation(request);
  assert.equal(response?.status, 403);
  assert.deepEqual(await response?.json(), {
    ok: false,
    error: "Cross-origin request rejected.",
  });
});

test("Sec-Fetch-Site blocks cross-site requests even without Origin", async () => {
  const request = new Request("https://atlas.example/api/deploy", {
    method: "POST",
    headers: { "sec-fetch-site": "cross-site" },
  });

  const response = rejectCrossOriginMutation(request);
  assert.equal(response?.status, 403);
  assert.deepEqual(await response?.json(), {
    ok: false,
    error: "Cross-site request rejected.",
  });
});

test("non-browser clients may omit browser origin headers", () => {
  const request = new Request("https://atlas.example/api/deploy", { method: "POST" });
  assert.equal(rejectCrossOriginMutation(request), null);
});
