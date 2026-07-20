import { DeploymentsPage } from "@/components/workspace/workspace-pages";
import { requireWorkspaceData } from "@/lib/workspace";
import { listWorkspaceReleases } from "@/lib/github/releases";
import { syncDeploymentIncidents } from "@/lib/github/deployment-incidents";

export const dynamic = "force-dynamic";
export const metadata = { title: "Deployments · Atlas" };

export default async function Page() {
  const data = await requireWorkspaceData("/app/deployments");
  const repositories = data.githubRepositories ?? [];

  // Read-only: Atlas reports the releases the repository already records. A
  // failure here must not take the page down with it — the empty state says
  // what happened rather than showing a stack trace.
  let releases: Awaited<ReturnType<typeof listWorkspaceReleases>> = [];
  let unreachable = false;
  if (repositories.length > 0) {
    try {
      releases = await listWorkspaceReleases(
        repositories
          .filter((repository) => repository.syncStatus === "active")
          .map((repository) => ({
            installationId: repository.installationId,
            fullName: repository.fullName,
          })),
      );
    } catch {
      unreachable = true;
    }
  }

  // A failed deploy is a real incident on real code, so record it.
  //
  // The write lives here rather than in a background job because Atlas has no
  // scheduler, and rather than in the GitHub webhook because a webhook needs a
  // publicly reachable URL that a local install does not have. Reading this
  // page is therefore what syncs. It is idempotent on the deployment id, so
  // repeated visits update one row instead of accumulating duplicates.
  //
  // The production path is the deployment_status webhook, which would make this
  // real-time and remove the page-load side effect entirely.
  if (releases.length > 0) {
    try {
      await syncDeploymentIncidents({
        provider: data.provider,
        workspaceId: data.workspace.id,
        releases,
      });
    } catch {
      // Recording is best-effort; the deployment list is still correct.
    }
  }

  return (
    <DeploymentsPage
      data={data}
      releases={releases}
      unreachable={unreachable}
      hasRepositories={repositories.length > 0}
    />
  );
}
