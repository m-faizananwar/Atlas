import { proposeInfrastructure } from "@/lib/agents/infra-architect";
import { requireWorkspaceData } from "@/lib/workspace";
import { missingRunIdResponse, runIdFromRequest } from "@/lib/run";
import { emit } from "@/lib/bus";
import { rejectCrossOriginMutation } from "@/lib/http-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 400;

const activeRuns = new Set<string>();

/**
 * Propose infrastructure for a connected repository.
 *
 * There is deliberately no apply endpoint. Atlas generates, validates, and
 * policy-checks a plan; the operator applies it from their own account, where
 * the Terraform state lives and where a plan can report what will actually be
 * replaced. No cloud credentials are accepted or stored by Atlas.
 */
export async function POST(request: Request) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) return rejected;

  let workspace;
  try {
    workspace = await requireWorkspaceData("/app/repositories");
  } catch {
    return Response.json({ ok: false, error: "Sign in required." }, { status: 401 });
  }

  const runId = runIdFromRequest(request);
  if (!runId) return missingRunIdResponse();

  const body = (await request.json().catch(() => null)) as {
    fullName?: string;
    provider?: "aws" | "gcp" | "azure";
  } | null;
  if (!body?.fullName) {
    return Response.json({ ok: false, error: "fullName is required." }, { status: 400 });
  }

  const connected = workspace.githubRepositories?.find(
    (repo: { fullName: string }) => repo.fullName === body.fullName,
  );
  if (!connected) {
    return Response.json(
      { ok: false, error: "That repository is not connected to this workspace." },
      { status: 403 },
    );
  }

  const activeKey = `${workspace.workspace.id}:infra:${connected.fullName}`;
  if (activeRuns.has(activeKey)) {
    return Response.json(
      { ok: false, error: "A proposal is already being generated for this repository." },
      { status: 409 },
    );
  }
  activeRuns.add(activeKey);

  void (async () => {
    try {
      await proposeInfrastructure({
        runId,
        installationId: connected.installationId,
        fullName: connected.fullName,
        defaultBranch: connected.defaultBranch || "main",
        provider: body.provider ?? "aws",
      });
    } catch (error) {
      emit(runId, "atlas.voice", {
        tone: "pain",
        message: error instanceof Error ? error.message : "Infrastructure proposal failed",
      });
    } finally {
      activeRuns.delete(activeKey);
    }
  })();

  return Response.json({ ok: true, runId, repository: body.fullName });
}
