import { analyzeRepository } from "@/lib/agents/analyzer";
import { requireWorkspaceData } from "@/lib/workspace";
import { missingRunIdResponse, runIdFromRequest } from "@/lib/run";
import { emit } from "@/lib/bus";
import { rejectCrossOriginMutation } from "@/lib/http-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const activeRuns = new Set<string>();

/**
 * Release Commander: analyse a connected repository for production fragility
 * before anything breaks.
 *
 * Unlike ProofPatch this only READS — GitHub Contents API, no clone, no
 * container, no execution — so it is the one real-repository capability that
 * works on a hosted instance without a Docker socket.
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

  const body = (await request.json().catch(() => null)) as { fullName?: string } | null;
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

  const activeKey = `${workspace.workspace.id}:analyze:${connected.fullName}`;
  if (activeRuns.has(activeKey)) {
    return Response.json(
      { ok: false, error: "An analysis is already running for this repository." },
      { status: 409 },
    );
  }
  activeRuns.add(activeKey);

  void (async () => {
    try {
      await analyzeRepository({
        runId,
        installationId: connected.installationId,
        fullName: connected.fullName,
        defaultBranch: connected.defaultBranch || "main",
      });
    } catch (error) {
      emit(runId, "atlas.voice", {
        tone: "pain",
        message: error instanceof Error ? error.message : "Analysis failed",
      });
    } finally {
      activeRuns.delete(activeKey);
    }
  })();

  return Response.json({ ok: true, runId, repository: body.fullName });
}
