import { requireWorkspaceData } from "@/lib/workspace";
import { buildEngineeringGraph } from "@/lib/github/engineering-graph";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The engineering graph for a connected repository.
 *
 * GET rather than POST: it is a read, it is loaded lazily by the memory page so
 * the page paints before GitHub responds, and it is workspace-scoped through
 * the session. `?repo=` selects among connected repositories.
 */
export async function GET(request: Request) {
  let workspace;
  try {
    workspace = await requireWorkspaceData("/app/memory");
  } catch {
    return Response.json({ ok: false, error: "Sign in required." }, { status: 401 });
  }

  const url = new URL(request.url);
  const fullName = url.searchParams.get("repo");
  const connected = fullName
    ? workspace.githubRepositories?.find((repo) => repo.fullName === fullName)
    : workspace.githubRepositories?.find((repo) => repo.syncStatus === "active");
  if (!connected) {
    return Response.json({ ok: false, error: "No connected repository." }, { status: 404 });
  }

  try {
    const graph = await buildEngineeringGraph({
      installationId: connected.installationId,
      fullName: connected.fullName,
      defaultBranch: connected.defaultBranch || "main",
      provider: workspace.provider,
      workspaceId: workspace.workspace.id,
    });
    return Response.json({ ok: true, repo: connected.fullName, ...graph });
  } catch (error) {
    return Response.json(
      { ok: false, error: error instanceof Error ? error.message : "Graph failed." },
      { status: 500 },
    );
  }
}
