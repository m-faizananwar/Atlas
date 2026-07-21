import { WorkspaceHome } from "@/components/workspace/workspace-home";
import { requireWorkspaceData } from "@/lib/workspace";
import { listWorkspaceReleases } from "@/lib/github/releases";

export const dynamic = "force-dynamic";
export const metadata = { title: "Workspace · Atlas" };

export default async function WorkspacePage() {
  const data = await requireWorkspaceData("/app");

  // The Recent Activity card shows the connected repository's real release
  // history, read straight from GitHub — the same source /app/deployments uses.
  // readWorkspaceActivity returns deployments: [] on purpose (Atlas runs no
  // pipeline of its own), so we enrich here rather than fabricate. Best-effort:
  // a GitHub read failure must never take the home page down — the card just
  // falls back to its onboarding state.
  const repositories = (data.githubRepositories ?? []).filter(
    (repository) => repository.syncStatus === "active",
  );
  if (repositories.length > 0) {
    try {
      const { releases } = await listWorkspaceReleases(
        repositories.map((repository) => ({
          installationId: repository.installationId,
          fullName: repository.fullName,
        })),
      );
      data.deployments = releases.slice(0, 6).map((release) => ({
        id: release.id,
        version: release.version,
        status: release.state,
        risk: release.risk,
        commitSha: release.commitSha,
        createdAt: release.publishedAt ?? 0,
        environment: release.environment,
      }));
    } catch {
      // Leave deployments empty; the card shows its onboarding state.
    }
  }

  return <WorkspaceHome data={data} />;
}
