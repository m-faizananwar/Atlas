import { DeploymentsPage } from "@/components/workspace/workspace-pages";
import { requireWorkspaceData } from "@/lib/workspace";
import { listWorkspaceReleases } from "@/lib/github/releases";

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

  return (
    <DeploymentsPage
      data={data}
      releases={releases}
      unreachable={unreachable}
      hasRepositories={repositories.length > 0}
    />
  );
}
