import { inspectRepository } from "@/lib/repo-inspect";
import { requireWorkspaceData } from "@/lib/workspace";
import { rejectCrossOriginMutation } from "@/lib/http-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Tell the operator whether Atlas can work with a connected repository, and
 * which test command it actually declares — before anything is cloned or run.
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

  const body = (await request.json().catch(() => null)) as { fullName?: string } | null;
  if (!body?.fullName) {
    return Response.json({ ok: false, error: "fullName is required." }, { status: 400 });
  }

  // Same boundary as ProofPatch: only repositories this workspace connected.
  const connected = workspace.githubRepositories?.find(
    (repo: { fullName: string }) => repo.fullName === body.fullName,
  );
  if (!connected) {
    return Response.json(
      { ok: false, error: "That repository is not connected to this workspace." },
      { status: 403 },
    );
  }

  const inspection = await inspectRepository({
    installationId: connected.installationId,
    fullName: connected.fullName,
  });

  return Response.json({ ok: true, inspection });
}
