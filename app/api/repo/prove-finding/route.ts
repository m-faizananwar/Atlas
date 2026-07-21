import { proveFinding } from "@/lib/repo-proofpatch";
import type { Finding } from "@/lib/agents/schemas-analysis";
import { requireWorkspaceData } from "@/lib/workspace";
import { missingRunIdResponse, runIdFromRequest } from "@/lib/run";
import { emit } from "@/lib/bus";
import { rejectCrossOriginMutation } from "@/lib/http-security";
import { repoProofPatchEnabled } from "@/lib/runtime";
import { recordRunOutcome } from "@/lib/workspace-records";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 600;

// Each finding is a full clone + install + two Codex passes + container runs, so
// a batch is proved sequentially and bounded — never a fan-out that could thrash
// the Docker host.
const MAX_FINDINGS = 8;
const activeRuns = new Set<string>();

/**
 * Prove Release Commander findings and, for each that reproduces red→green and
 * clears review, open a draft pull request.
 *
 * Authenticated and real-execution only — identical gating to ProofPatch, since
 * it clones real code and runs Codex against it. A single finding is just a
 * batch of one.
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
  if (!repoProofPatchEnabled()) {
    return Response.json(
      { ok: false, error: "Real-repository execution is not enabled on this host." },
      { status: 503 },
    );
  }

  const runId = runIdFromRequest(request);
  if (!runId) return missingRunIdResponse();

  const body = (await request.json().catch(() => null)) as {
    fullName?: string;
    branch?: string;
    runnerImageId?: string;
    findings?: Array<{ findingId?: string; finding?: Finding; testCommand?: string }>;
  } | null;

  if (!body?.fullName || !Array.isArray(body.findings) || body.findings.length === 0) {
    return Response.json({ ok: false, error: "fullName and findings are required." }, { status: 400 });
  }

  const branch = body.branch?.trim();
  if (branch && !/^[A-Za-z0-9._/-]{1,255}$/.test(branch)) {
    return Response.json({ ok: false, error: "Invalid branch name." }, { status: 400 });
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
  if (connected.archived) {
    return Response.json({ ok: false, error: "Repository is archived." }, { status: 409 });
  }

  // Only well-formed findings, capped. The contents are advisory prompt input
  // only — every security decision above is independent of them.
  const findings = body.findings
    .filter((f): f is { findingId: string; finding: Finding; testCommand?: string } =>
      Boolean(f && typeof f.findingId === "string" && f.finding && typeof f.finding.file === "string"),
    )
    .slice(0, MAX_FINDINGS);
  if (findings.length === 0) {
    return Response.json({ ok: false, error: "No valid findings supplied." }, { status: 400 });
  }

  const activeKey = `${workspace.workspace.id}:${connected.fullName}`;
  if (activeRuns.has(activeKey)) {
    return Response.json(
      { ok: false, error: "A run is already active for this repository." },
      { status: 409 },
    );
  }
  activeRuns.add(activeKey);

  void (async () => {
    try {
      for (let i = 0; i < findings.length; i++) {
        const entry = findings[i];
        emit(runId, "prove.batch.progress", { index: i + 1, total: findings.length, findingId: entry.findingId });
        // One finding's failure never aborts the batch — proveFinding already
        // catches internally and returns an "error"/"unproven" result, but guard
        // here too so an unexpected throw cannot strand the rest.
        let result;
        try {
          result = await proveFinding({
            runId,
            installationId: connected.installationId,
            fullName: connected.fullName,
            defaultBranch: connected.defaultBranch || "main",
            targetBranch: branch || connected.defaultBranch || "main",
            runnerImageId: body.runnerImageId,
            findingId: entry.findingId,
            finding: entry.finding,
            testCommand: entry.testCommand,
          });
        } catch (error) {
          emit(runId, "prove.finding.result", {
            findingId: entry.findingId,
            status: "error",
            error: error instanceof Error ? error.message : "Prove failed",
          });
          continue;
        }

        // Record only the proven, PR'd findings against the workspace — the same
        // trace ProofPatch leaves. A degraded workspace must not fail the run.
        if (result.status === "draft-pr") {
          try {
            await recordRunOutcome({
              provider: workspace.provider,
              workspaceId: workspace.workspace.id,
              outcome: {
                runId: `${runId}:${entry.findingId}`,
                title: `${result.repository} · proved "${entry.finding.title.slice(0, 60)}"`,
                severity: "repair",
                status: "recovered",
                rootCause: `Predicted risk "${entry.finding.title}" was reproduced as a failing test on ${result.repository}, fixed in ${result.files?.length ?? 0} file(s), and the test passed on re-run.`,
                memory: {
                  title: `Proven fix · ${result.repository}`,
                  summary: `${entry.finding.title} — red→green proof via \`${result.testCommand ?? "derived test"}\`.${result.pullRequestUrl ? ` Draft PR: ${result.pullRequestUrl}` : ""}`,
                  evidenceCount: result.files?.length ?? 0,
                  confidence: result.review?.confidence ?? 85,
                },
                startedAt: Date.now(),
              },
            });
          } catch {
            // proven and PR'd; recording is best-effort.
          }
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Prove run failed";
      emit(runId, "atlas.voice", { tone: "pain", message });
    } finally {
      activeRuns.delete(activeKey);
    }
  })();

  return Response.json({ ok: true, runId, repository: body.fullName, count: findings.length });
}
