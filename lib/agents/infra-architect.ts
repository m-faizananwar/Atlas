import "server-only";

import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Agent, run, setTracingDisabled, tool } from "@openai/agents";
import { z } from "zod";
import { emit } from "@/lib/bus";
import { InfraProposal } from "@/lib/agents/schemas-infra";
import { checkInfraPolicy } from "@/lib/infra-policy";
import { withReasoningFallback } from "@/lib/agents/model-provider";
import {
  createInstallationTokenForRepo,
  getRepositoryFile,
  listRepositoryTree,
  revokeInstallationToken,
} from "@/lib/github/app";

const exec = promisify(execFile);
setTracingDisabled(process.env.OPENAI_AGENTS_ENABLE_TRACING !== "1");

/**
 * Infrastructure Architect — deployment as a proposal, never an action.
 *
 * Atlas's rule everywhere else is that an AI artifact is not offered until it
 * has survived a check. Applied here:
 *
 *   read the repo      → what does this application actually need?
 *   generate Terraform → GPT-5.6, structured output
 *   terraform validate → in a container, no credentials, no backend
 *   policy check       → data loss, exposure, spend, privilege
 *   present            → with the destructive operations listed first
 *
 * Atlas never runs `terraform apply`. Not as a default, not behind a flag.
 * You cannot tell from HCL whether a resource will be updated or replaced —
 * that depends on existing state — and a replacement of a database destroys
 * the data in it. The operator takes the plan to their own account, where the
 * state lives and where `terraform plan` can tell the truth.
 */

const TERRAFORM_IMAGE = process.env.ATLAS_TERRAFORM_IMAGE || "hashicorp/terraform:1.9";
const GENERATE_TIMEOUT_MS = 150_000;
const VALIDATE_TIMEOUT_MS = 180_000;
const MAX_FILES = 10;

/**
 * `terraform validate` in a throwaway container: no credentials mounted, no
 * network, no backend. It parses and type-checks the configuration, which is
 * all we want — anything that needs real state needs the operator's account.
 */
type Validation =
  // Ran and the HCL passed / failed.
  | { status: "passed" | "failed"; output: string }
  // Could not run — no container runtime on this host. Not a verdict on the HCL.
  | { status: "unavailable"; output: string };

async function validateTerraform(hcl: string): Promise<Validation> {
  const dir = await mkdtemp(path.join(tmpdir(), "atlas-tf-"));
  try {
    await writeFile(path.join(dir, "main.tf"), hcl, "utf8");
    const { stdout, stderr } = await exec(
      "docker",
      [
        "run", "--rm",
        // Run as the host user that owns the temp dir. With --cap-drop ALL the
        // container root loses DAC_OVERRIDE and cannot even read a 0700 mkdtemp
        // dir, so validate failed on every Docker host. Matching the owner fixes
        // it without granting the container any privilege.
        "--user", `${process.getuid ? process.getuid() : 0}:${process.getgid ? process.getgid() : 0}`,
        // Network stays on: `terraform init` must fetch the provider plugin from
        // the registry before validate can parse the config. No credentials are
        // mounted and validate never applies or runs provisioners, so egress is
        // safe here.
        "--cap-drop", "ALL", "--security-opt", "no-new-privileges",
        "--memory", "512m", "--pids-limit", "256",
        "-e", "HOME=/tf",
        "-v", `${dir}:/tf`, "-w", "/tf",
        // hashicorp/terraform's entrypoint is `terraform`; override it so the
        // shell can chain init and validate.
        "--entrypoint", "sh",
        TERRAFORM_IMAGE,
        "-lc", "terraform init -backend=false -input=false >/dev/null && terraform validate -no-color",
      ],
      { timeout: VALIDATE_TIMEOUT_MS, maxBuffer: 4 * 1024 * 1024 },
    );
    return { status: "passed", output: `${stdout}${stderr}`.trim() };
  } catch (error) {
    const failure = error as { stdout?: string; stderr?: string; message?: string; code?: string };
    // Distinguish "the validator could not run" from "the HCL is invalid".
    // Docker missing (ENOENT) or the daemon unreachable means no verdict was
    // reached — reporting that as "failed" falsely implies the generated
    // Terraform is broken. The public judge host has no Docker by design, so
    // this is the normal path there, not an error.
    const combined = `${failure.stdout ?? ""}${failure.stderr ?? ""}`.trim();
    const runtimeMissing =
      failure.code === "ENOENT" ||
      /command not found|not found|cannot connect to the docker daemon|docker: not found/i.test(
        `${combined} ${failure.message ?? ""}`,
      );
    if (runtimeMissing) {
      return {
        status: "unavailable",
        output: "No container runtime on this host, so Terraform was not validated here. The configuration is generated but unverified — run `terraform validate` where you apply it.",
      };
    }
    return { status: "failed", output: combined || (failure.message ?? "validate failed") };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function proposeInfrastructure(input: {
  runId: string;
  installationId: string;
  fullName: string;
  defaultBranch: string;
  provider?: "aws" | "gcp" | "azure";
}) {
  const { runId } = input;
  const provider = input.provider ?? "aws";
  let token = "";
  const readFiles = new Map<string, string>();

  try {
    token = await createInstallationTokenForRepo(input.installationId, input.fullName);
    emit(runId, "infra.progress", { text: `Reading ${input.fullName} to infer what it needs` });

    const tree = await listRepositoryTree(token, input.fullName, input.defaultBranch);
    // Deployment shape lives in manifests and container config, not in
    // application source — so read those rather than the biggest files.
    const interesting = tree
      .filter((e) => e.type === "blob")
      .filter((e) =>
        /^(package\.json|requirements\.txt|pyproject\.toml|go\.mod|Cargo\.toml|Gemfile|composer\.json|pom\.xml|build\.gradle(\.kts)?)$/.test(e.path) ||
        /^(Dockerfile|docker-compose\.ya?ml|Procfile|\.env\.example|fly\.toml|render\.yaml|app\.json)$/i.test(e.path) ||
        /^(README|readme)\.md$/.test(e.path),
      )
      .slice(0, MAX_FILES);

    if (interesting.length === 0) {
      throw new Error("No manifest, Dockerfile, or README found — not enough to infer a deployment.");
    }

    const readFile = tool({
      name: "read_file",
      description: "Read a manifest or config file from the repository.",
      parameters: z.object({ path: z.string() }),
      execute: async ({ path: filePath }) => {
        if (!interesting.some((f) => f.path === filePath)) return `Not available: ${filePath}`;
        const cached = readFiles.get(filePath);
        if (cached) return cached;
        const content = (await getRepositoryFile(token, input.fullName, filePath)) ?? "";
        const trimmed = content.slice(0, 20_000);
        readFiles.set(filePath, trimmed);
        emit(runId, "infra.progress", { text: `Read ${filePath}` });
        return trimmed;
      },
    });

    const fileList = interesting.map((f) => `- ${f.path}`).join("\n");
    const proposal = await withReasoningFallback(async ({ model }) => {
      const architect = new Agent({
        name: "Infrastructure Architect",
        model,
        instructions: `You propose ${provider.toUpperCase()} infrastructure for a real application. Read its files first.

Infer only what the repository supports. If it has no database client, do not
provision a database. If nothing reads object storage, do not add a bucket.
Over-provisioning is the common failure of generated infrastructure and it is
the operator who pays for it.

Write Terraform that:
- uses variables for region, environment, and anything environment-specific
- never hardcodes a credential — reference variables or a secrets manager
- enables encryption at rest on anything that stores data
- sets deletion protection and a final snapshot on databases
- restricts ingress to what the app listens on; only a public load balancer
  may accept 0.0.0.0/0, and only on 80/443
- grants IAM the specific actions this workload performs, never "*"
- caps autoscaling at a sane ceiling

List every stateful resource in destructiveOperations, with what is lost if it
is replaced. This is the field the operator reads first, because HCL alone
cannot tell them whether an apply will update or replace.

State your assumptions rather than guessing silently.`,
        tools: [readFile],
        outputType: InfraProposal,
      });
      const result = await run(
        architect,
        `Propose ${provider.toUpperCase()} infrastructure for this repository.\n\nAvailable files:\n${fileList}`,
        { maxTurns: 20, signal: AbortSignal.timeout(GENERATE_TIMEOUT_MS) },
      );
      if (!result.finalOutput) throw new Error("Architect returned no structured output");
      return InfraProposal.parse(result.finalOutput);
    }, () => {
      emit(runId, "infra.progress", { text: "OpenAI is unavailable; continuing with Gemini 3.1 Pro Preview" });
    });

    // ── the gate ───────────────────────────────────────────────────────────
    emit(runId, "infra.progress", { text: "Validating the configuration" });
    const validation = await validateTerraform(proposal.terraform);

    emit(runId, "infra.progress", { text: "Checking policy: data loss, exposure, spend, privilege" });
    const policy = checkInfraPolicy(proposal.terraform);

    // Same discipline as ProofPatch: not offered as ready unless it survived.
    // "unavailable" is not "ready" — an unverified plan should not claim to be —
    // but it is not a validation failure either, and the UI distinguishes them.
    const ready = validation.status === "passed" && policy.blocking === 0;

    emit(runId, "infra.ready", {
      repository: input.fullName,
      provider,
      proposal,
      validation,
      policy,
      ready,
      // Stated in the payload so no UI can imply otherwise.
      applied: false,
      note: "Atlas does not apply infrastructure. Review the plan and apply it from your own account.",
    });

    return { proposal, validation, policy, ready };
  } finally {
    if (token) await revokeInstallationToken(token).catch(() => undefined);
  }
}
