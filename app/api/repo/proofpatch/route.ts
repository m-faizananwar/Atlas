import { proofPatchRepository } from "@/lib/repo-proofpatch";
import { requireWorkspaceData } from "@/lib/workspace";
import { missingRunIdResponse, runIdFromRequest } from "@/lib/run";
import { emit } from "@/lib/bus";
import { rejectCrossOriginMutation } from "@/lib/http-security";
import { repoProofPatchEnabled } from "@/lib/runtime";
import { recordRunOutcome } from "@/lib/workspace-records";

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
    branch?: string;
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

  // A branch is a git ref that becomes a shell argument to `git clone` and a
  // JSON field to the GitHub API. Constrain it to the characters a ref can
  // legally contain so it can never carry an option or an injection.
  const branch = body.branch?.trim();
  if (branch && !/^[A-Za-z0-9._/-]{1,255}$/.test(branch)) {
    return Response.json({ ok: false, error: "Invalid branch name." }, { status: 400 });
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
        targetBranch: branch || connected.defaultBranch || "main",
        testCommand: body.testCommand!,
        runnerImageId: body.runnerImageId,
        agenticSetup: body.agenticSetup === true,
        openPullRequest: body.openPullRequest === true,
      });
      emit(runId, "patch.ready", {
        summary: `Proved on ${result.repository}: \`${result.testCommand}\` failed, then passed.`,
        diff: result.diff,
        files: result.files,
        source: result.repairProvider,
        blastRadius: "scoped",
        repository: result.repository,
        pullRequestUrl: result.pullRequestUrl,
      });

      // Record the run against the workspace.
      //
      // Until now only the seeded control-room scenario wrote to Incidents and
      // Engineering Memory, so the simulation owned the workspace while real
      // work on a real repository left no trace anywhere in the product. That
      // is backwards: this run cloned the user's code, ran their own test
      // command, had Codex repair it, and re-ran the identical command to
      // prove the fix. It is the most real thing Atlas does and it was
      // invisible.
      //
      // Failing to record must not fail the run — the proof already happened
      // and the operator has the diff and the PR regardless.
      try {
        await recordRunOutcome({
          provider: workspace.provider,
          workspaceId: workspace.workspace.id,
          outcome: {
            runId,
            title: `${result.repository} · ${result.testCommand}`,
            severity: "repair",
            status: "recovered",
            rootCause: `\`${result.testCommand}\` failed on ${result.repository}. Codex repaired ${result.files.length} file${result.files.length === 1 ? "" : "s"} and the identical command passed on re-run.`,
            memory: {
              title: `Verified repair · ${result.repository}`,
              summary: `${result.files.join(", ")} - red-to-green proof on \`${result.testCommand}\`.${result.pullRequestUrl ? ` Pull request: ${result.pullRequestUrl}` : ""}`,
              // Evidence here is the files the patch actually touched, not an
              // invented score.
              evidenceCount: result.files.length,
              confidence: 90,
            },
            startedAt: Date.now(),
          },
        });
      } catch {
        // Degraded workspace, successful run. Stay quiet.
      }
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
