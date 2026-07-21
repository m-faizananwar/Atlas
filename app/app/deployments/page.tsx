import { DeploymentsPage } from "@/components/workspace/workspace-pages";
import { requireWorkspaceData } from "@/lib/workspace";
import { listWorkspaceReleases } from "@/lib/github/releases";
import { syncDeploymentIncidents } from "@/lib/github/deployment-incidents";
import { listWorkflowRuns, type WorkflowRun } from "@/lib/github/repo-context";
import { createInstallationToken, revokeInstallationToken } from "@/lib/github/app";

export const dynamic = "force-dynamic";
export const metadata = { title: "Deployments · Atlas" };

export default async function Page() {
  const data = await requireWorkspaceData("/app/deployments");
  const repositories = data.githubRepositories ?? [];

  // Read-only: Atlas reports the releases the repository already records. A
  // failure here must not take the page down — but it must also not masquerade
  // as an empty repository. Per-repo errors come back explicitly so the page
  // can distinguish "nothing to show" from "could not read".
  let releases: Array<
    Awaited<ReturnType<typeof listWorkspaceReleases>>["releases"][number]
  > = [];
  let unreachable = false;
  if (repositories.length > 0) {
    try {
      const result = await listWorkspaceReleases(
        repositories
          .filter((repository) => repository.syncStatus === "active")
          .map((repository) => ({
            installationId: repository.installationId,
            fullName: repository.fullName,
          })),
      );
      releases = result.releases;
      // Every connected repo failed to read → treat as unreachable rather than
      // "no releases". A partial failure still renders what succeeded.
      unreachable = result.releases.length === 0 && result.errors.length > 0;
      if (result.errors.length > 0) {
        console.error("[deployments] GitHub read errors:", result.errors);
      }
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

  // CI ingestion — real GitHub Actions runs for the first connected repository.
  // Best-effort: a failure here must not take the deployment list down.
  let ciRuns: Array<WorkflowRun & { fullName: string }> = [];
  const ciRepo = repositories.find((r) => r.syncStatus === "active");
  if (ciRepo) {
    let token: string | null = null;
    try {
      token = await createInstallationToken(ciRepo.installationId);
      const runs = await listWorkflowRuns({ token, fullName: ciRepo.fullName, limit: 12 });
      ciRuns = runs.map((run) => ({ ...run, fullName: ciRepo.fullName }));
    } catch {
      // No CI, no access, or rate limited — leave empty.
    } finally {
      if (token) await revokeInstallationToken(token).catch(() => {});
    }
  }

  return (
    <DeploymentsPage
      data={data}
      releases={releases}
      unreachable={unreachable}
      hasRepositories={repositories.length > 0}
      ciRuns={ciRuns}
    />
  );
}
