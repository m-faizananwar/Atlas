import { proofPatchRepository } from "@/lib/repo-proofpatch";
import { requireWorkspaceData } from "@/lib/workspace";
import { missingRunIdResponse, runIdFromRequest } from "@/lib/run";
import { emit } from "@/lib/bus";
import { rejectCrossOriginMutation } from "@/lib/http-security";
import { repoProofPatchEnabled } from "@/lib/runtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 600;

const activeRuns = new Set<string>();

/**
 * Run ProofPatch against a repository the signed-in user has connected.
 *
 * Authenticated only: this clones real code and executes the project's own
 * test command, so it is never exposed on the public sandbox.
 */
export async function POST(request: Request) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) return rejected;
  // Fails closed if there is no validated workspace session.
  let workspace;
  try {
    workspace = await requireWorkspaceData("/app/repositories");
  } catch {
    return Response.json({ ok: false, error: "Sign in required." }, { status: 401 });
  }
  if (!repoProofPatchEnabled()) {
    return Response.json(
      { ok: false, error: "Real-repository ProofPatch is not enabled on this host." },
      { status: 503 },
    );
  }

  const runId = runIdFromRequest(request);
  if (!runId) return missingRunIdResponse();
  const body = (await request.json().catch(() => null)) as {
    fullName?: string;
    testCommand?: string;
    runnerImageId?: string;
    agenticSetup?: boolean;
    openPullRequest?: boolean;
  } | null;

  if (!body?.fullName || !body?.testCommand) {
    return Response.json(
      { ok: false, error: "fullName and testCommand are required." },
      { status: 400 },
    );
  }

  // The repository must be one this workspace actually connected — never an
  // arbitrary string from the client.
  const connected = workspace.githubRepositories?.find(
    (repo: { fullName: string }) => repo.fullName === body.fullName,
  );
  if (!connected) {
    return Response.json(
      { ok: false, error: "That repository is not connected to this workspace." },
      { status: 403 },
    );
  }
  if (connected.archived) {
    return Response.json({ ok: false, error: "Repository is archived." }, { status: 409 });
  }

  const activeKey = `${workspace.workspace.id}:${connected.fullName}`;
  if (activeRuns.has(activeKey)) {
    return Response.json({ ok: false, error: "A ProofPatch run is already active for this repository." }, { status: 409 });
  }
  activeRuns.add(activeKey);

  void (async () => {
    try {
      const result = await proofPatchRepository({
        runId,
        installationId: connected.installationId,
        fullName: connected.fullName,
        defaultBranch: connected.defaultBranch || "main",
        testCommand: body.testCommand!,
        runnerImageId: body.runnerImageId,
        agenticSetup: body.agenticSetup === true,
        openPullRequest: body.openPullRequest === true,
      });
      emit(runId, "patch.ready", {
        summary: `Proved on ${result.repository}: \`${result.testCommand}\` failed, then passed.`,
        diff: result.diff,
        files: result.files,
        source: "codex",
        blastRadius: "scoped",
        repository: result.repository,
        pullRequestUrl: result.pullRequestUrl,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "ProofPatch failed";
      // Deliberately not emitting verify.result here. The engine emits the
      // verdict as soon as the green run completes, so a later failure — most
      // often opening the pull request against a protected branch — must not
      // overwrite a genuine red-to-green proof with "failed".
      emit(runId, "atlas.voice", { tone: "pain", message });
    } finally {
      activeRuns.delete(activeKey);
    }
  })();

  return Response.json({ ok: true, runId, repository: body.fullName });
}
