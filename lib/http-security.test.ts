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

test("behind a TLS-terminating proxy, https Origin matches the forwarded host", () => {
  // The proxy forwards to the app over http, so request.url is http://… while
  // the browser Origin is https://…. Same site — must be accepted.
  const request = new Request("http://127.0.0.1:3000/api/deploy", {
    method: "POST",
    headers: {
      origin: "https://atlas.example",
      "x-forwarded-host": "atlas.example",
      "sec-fetch-site": "same-origin",
    },
  });

  assert.equal(rejectCrossOriginMutation(request), null);
});

test("a forged forwarded host still cannot smuggle a cross-origin request", () => {
  const request = new Request("http://127.0.0.1:3000/api/deploy", {
    method: "POST",
    headers: { origin: "https://hostile.example", "x-forwarded-host": "atlas.example" },
  });

  assert.equal(rejectCrossOriginMutation(request)?.status, 403);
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
