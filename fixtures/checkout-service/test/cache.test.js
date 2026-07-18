import test from "node:test";
import assert from "node:assert/strict";
import { readCheckout } from "../src/cache.js";

test("serves a legacy checkout record while the v2 namespace is cold", () => {
  const cache = new Map([["checkout:order-42", { id: "order-42", status: "paid" }]]);
  assert.deepEqual(readCheckout(cache, "order-42"), { id: "order-42", status: "paid" });
});
