import assert from "node:assert/strict";
import test from "node:test";
import { checkInfraPolicy } from "@/lib/infra-policy";

/**
 * These are the four ways generated infrastructure actually hurts people, and
 * `terraform validate` passes on every one of them. If these checks regress,
 * Atlas would present a dangerous plan as ready.
 */

const blocked = (hcl: string) => checkInfraPolicy(hcl).blocking > 0;
const rules = (hcl: string) => checkInfraPolicy(hcl).findings.map((f) => f.rule);

test("world-open ingress on a non-web port is blocking", () => {
  assert.equal(blocked('ingress { from_port = 5432\n cidr_blocks = ["0.0.0.0/0"] }'), true);
});

test("a public load balancer on 443 is allowed", () => {
  assert.equal(blocked('ingress { from_port = 443\n cidr_blocks = ["0.0.0.0/0"] }'), false);
});

test("wildcard IAM actions are blocking", () => {
  assert.equal(blocked('policy = jsonencode({ "Action": "*", "Resource": "arn:x" })'), true);
});

test("skipping a final snapshot is blocking — the data would be unrecoverable", () => {
  assert.equal(blocked('resource "aws_db_instance" "d" { skip_final_snapshot = true }'), true);
});

test("a hardcoded credential is blocking", () => {
  assert.equal(blocked('password = "hunter2supersecret"'), true);
});

test("a variable reference is not treated as a hardcoded credential", () => {
  assert.equal(blocked("password = var.db_password"), false);
});

test("an unencrypted database is flagged, an encrypted one is not", () => {
  assert.ok(rules('resource "aws_db_instance" "d" {}').includes("unencrypted-storage"));
  assert.ok(!rules('resource "aws_db_instance" "d" { storage_encrypted = true }').includes("unencrypted-storage"));
});

test("stateful resources are surfaced regardless of findings", () => {
  const result = checkInfraPolicy('resource "aws_db_instance" "d" { storage_encrypted = true\n deletion_protection = true }');
  assert.ok(result.statefulResources.includes("aws_db_instance"));
});

test("a clean configuration produces no blocking findings", () => {
  const clean = `
resource "aws_db_instance" "main" {
  storage_encrypted   = true
  deletion_protection = true
  password            = var.db_password
}`;
  assert.equal(checkInfraPolicy(clean).blocking, 0);
});
