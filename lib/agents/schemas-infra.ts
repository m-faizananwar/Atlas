import { z } from "zod";

/**
 * Infrastructure proposal — ProofPatch's epistemology applied to deployment.
 *
 * ProofPatch will not call a patch ready until a test proves it. The same rule
 * holds here: Atlas will not call a Terraform plan safe until it has been
 * parsed, validated, and checked against policy — and even then it stops at
 * the plan. Applying is the operator's action, not the agent's.
 *
 * The reason is specific rather than squeamish. You cannot read HCL and know
 * its blast radius: whether `aws_db_instance` creates or *replaces* depends on
 * existing state and which attributes changed, and a replacement destroys the
 * data. So the proposal carries an explicit destructive-operations list, and a
 * proposal that would destroy something says so before anything else.
 */

export const ResourceKind = z.enum([
  "compute", "database", "storage", "network", "identity",
  "queue", "cache", "cdn", "dns", "secrets", "observability",
]);

export const PlannedResource = z.object({
  /** Terraform address, e.g. aws_ecs_service.api */
  address: z.string().min(1),
  kind: ResourceKind,
  /** Why this exists, in terms of the application — not the provider docs. */
  purpose: z.string().min(10).max(300),
  /** True when losing it loses data. Drives the destructive-change warning. */
  stateful: z.boolean(),
  /** Rough monthly cost band; nobody can promise a number. */
  costBand: z.enum(["free", "low", "moderate", "high", "unknown"]),
});

export const PolicyFinding = z.object({
  rule: z.string().min(1),
  severity: z.enum(["blocking", "warning", "note"]),
  detail: z.string().min(10).max(400),
  /** The line or resource address that triggered it, so it is checkable. */
  evidence: z.string().max(300),
});

export const InfraProposal = z.object({
  /** What this deploys, in one paragraph an engineer could sanity-check. */
  summary: z.string().min(20).max(800),
  /** Detected application shape — what Atlas thinks it is deploying. */
  applicationModel: z.object({
    runtime: z.string().max(80),
    /** Ports the app actually listens on, read from the repo. */
    ports: z.array(z.number().int().positive()).max(6),
    needsDatabase: z.boolean(),
    needsObjectStorage: z.boolean(),
    statefulNotes: z.string().max(300),
  }),
  /** The Terraform. Validated before it is shown. */
  terraform: z.string().min(20),
  resources: z.array(PlannedResource).max(30),
  /** Anything in this list means the plan can delete or replace real data. */
  destructiveOperations: z.array(z.string().max(200)).max(20),
  assumptions: z.array(z.string().max(240)).max(10),
});

export type InfraProposal = z.infer<typeof InfraProposal>;
export type PolicyFinding = z.infer<typeof PolicyFinding>;
export type PlannedResource = z.infer<typeof PlannedResource>;
