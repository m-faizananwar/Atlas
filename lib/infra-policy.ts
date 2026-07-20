import type { PolicyFinding } from "@/lib/agents/schemas-infra";

/**
 * Static policy checks over generated Terraform.
 *
 * These are the four ways generated infrastructure code actually hurts people,
 * and none of them is a syntax error — `terraform validate` passes on all of
 * them:
 *
 *   data loss     a stateful resource that will be replaced, not updated
 *   exposure      a security group or bucket open to the internet
 *   spend         autoscaling or instance sizing with no ceiling
 *   privilege     an IAM policy with wildcard actions or resources
 *
 * A `blocking` finding means Atlas will not present the proposal as ready.
 * That is the same gate as ProofPatch: the artifact is not offered until it
 * has survived the check.
 */

type Rule = {
  id: string;
  severity: PolicyFinding["severity"];
  pattern: RegExp;
  detail: string;
  /** Suppress when this also matches — avoids flagging a correctly-guarded case. */
  unless?: RegExp;
};

const RULES: Rule[] = [
  // ── exposure ────────────────────────────────────────────────────────────
  {
    id: "open-ingress",
    severity: "blocking",
    pattern: /cidr_blocks\s*=\s*\[\s*"0\.0\.0\.0\/0"/,
    detail:
      "Ingress is open to the entire internet. Restrict to a load balancer security group, or to a known CIDR.",
    // A public ALB on 80/443 is legitimate; a database or SSH port is not.
    unless: /from_port\s*=\s*(80|443)\b/,
  },
  {
    id: "public-bucket",
    severity: "blocking",
    pattern: /acl\s*=\s*"public-read(-write)?"/,
    detail: "Object storage is world-readable. Use a bucket policy scoped to the principals that need it.",
  },
  {
    id: "unencrypted-storage",
    severity: "warning",
    pattern: /resource\s+"aws_(db_instance|s3_bucket|ebs_volume)"/,
    detail: "Confirm encryption at rest is enabled; it is off by default on some resources.",
    unless: /(storage_encrypted|server_side_encryption|encrypted)\s*=\s*true/,
  },

  // ── privilege ───────────────────────────────────────────────────────────
  {
    id: "wildcard-iam",
    severity: "blocking",
    pattern: /"Action"\s*:\s*(\[\s*)?"\*"/,
    detail: "IAM policy grants every action. Enumerate the actions this workload actually performs.",
  },
  {
    id: "wildcard-resource",
    severity: "warning",
    pattern: /"Resource"\s*:\s*(\[\s*)?"\*"/,
    detail: "IAM policy applies to every resource. Scope it to specific ARNs.",
  },

  // ── spend ───────────────────────────────────────────────────────────────
  {
    id: "unbounded-scaling",
    severity: "warning",
    pattern: /max_(size|capacity)\s*=\s*([1-9]\d{2,})/,
    detail: "Autoscaling ceiling is very high. A traffic spike or a loop becomes a bill with no upper bound.",
  },
  {
    id: "large-instance",
    severity: "warning",
    pattern: /instance_(class|type)\s*=\s*"[a-z0-9]+\.(2|4|8|12|16|24)?x?large"/,
    detail: "Instance size is well above a starting workload. Confirm this is intentional.",
  },

  // ── data loss ───────────────────────────────────────────────────────────
  {
    id: "no-deletion-protection",
    severity: "warning",
    pattern: /resource\s+"aws_(db_instance|rds_cluster)"/,
    detail: "Database has no deletion protection, so a later plan can destroy it without friction.",
    unless: /deletion_protection\s*=\s*true/,
  },
  {
    id: "skip-final-snapshot",
    severity: "blocking",
    pattern: /skip_final_snapshot\s*=\s*true/,
    detail: "Destroying this database would take no final snapshot. The data would be unrecoverable.",
  },
  {
    id: "force-destroy",
    severity: "warning",
    pattern: /force_destroy\s*=\s*true/,
    detail: "force_destroy lets Terraform delete a non-empty bucket or table without stopping.",
  },

  // ── correctness ─────────────────────────────────────────────────────────
  {
    id: "hardcoded-secret",
    severity: "blocking",
    pattern: /(password|secret|token|access_key)\s*=\s*"(?!var\.|data\.|random_)[^"]{8,}"/i,
    detail: "A credential appears to be hardcoded. Use a variable or a secrets manager reference.",
  },
  {
    id: "local-state",
    severity: "note",
    pattern: /backend\s+"local"/,
    detail: "State is local. Two people applying this will corrupt each other's state.",
  },
];

/** Resource types whose replacement destroys data rather than recreating it. */
const STATEFUL_TYPES = [
  "aws_db_instance", "aws_rds_cluster", "aws_dynamodb_table", "aws_s3_bucket",
  "aws_ebs_volume", "aws_efs_file_system", "aws_elasticache_cluster",
  "google_sql_database_instance", "azurerm_postgresql_server",
];

export function checkInfraPolicy(terraform: string): {
  findings: PolicyFinding[];
  blocking: number;
  statefulResources: string[];
} {
  const findings: PolicyFinding[] = [];

  for (const rule of RULES) {
    const match = terraform.match(rule.pattern);
    if (!match) continue;
    if (rule.unless && rule.unless.test(terraform)) continue;
    findings.push({
      rule: rule.id,
      severity: rule.severity,
      detail: rule.detail,
      evidence: match[0].slice(0, 200),
    });
  }

  // Surfaced separately because this is the risk you cannot see by reading:
  // whether these get updated or replaced depends on state, not on the HCL.
  const statefulResources = STATEFUL_TYPES.filter((type) =>
    new RegExp(`resource\\s+"${type}"`).test(terraform),
  );

  return {
    findings,
    blocking: findings.filter((f) => f.severity === "blocking").length,
    statefulResources,
  };
}

export { RULES as INFRA_POLICY_RULES, STATEFUL_TYPES };
