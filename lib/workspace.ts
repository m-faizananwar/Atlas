import "server-only";

import { redirect } from "next/navigation";
import { getLocalOperationalData, getLocalWorkspaceContext } from "@/lib/auth/local";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { isGitHubAppConfigured } from "@/lib/github/config";

export type WorkspaceProject = {
  id: string;
  name: string;
  service_name: string | null;
  repository_url: string | null;
};

export type WorkspaceData = {
  provider: "local" | "supabase";
  user: { id: string; email: string; fullName: string };
  workspace: { id: string; name: string; slug: string };
  role: string;
  projects: WorkspaceProject[];
  deployments: Array<{ id: string; version: string; status: string; risk: number; commitSha: string; createdAt: number }>;
  incidents: Array<{ id: string; title: string; status: string; severity: string; rootCause: string; createdAt: number }>;
  memories: Array<{ id: string; title: string; summary: string; evidenceCount: number; confidence: number; createdAt: number }>;
  githubAppConfigured: boolean;
  githubInstallations: Array<{ id: string; accountLogin: string; accountType: string; repositorySelection: string; status: string; updatedAt: number }>;
  githubRepositories: Array<{ id: string; installationId: string; name: string; fullName: string; ownerLogin: string; htmlUrl: string; defaultBranch: string; private: boolean; archived: boolean; syncStatus: string; lastSyncedAt: number }>;
  schemaReady: boolean;
};

/**
 * A workspace shows what the operator actually has.
 *
 * This previously returned the seeded checkout-service incident for every
 * account, so a brand-new user signed up and was told they had an active
 * project, a p95 latency, an open SEV-1, and a retrievable memory — none of
 * which was theirs. That is precisely the kind of fabrication the rest of the
 * product refuses to do, and it is worse here than anywhere else because it is
 * the first screen someone sees.
 *
 * A workspace with no connected repository now returns nothing, and the UI
 * shows an empty state that points at the sandbox. The seeded scenario still
 * exists — it is the demo — but it lives at /demo where it is labelled, not
 * dressed up as a stranger's production system.
 */
function workspaceActivity(hasRepositories: boolean) {
  if (!hasRepositories) {
    return { deployments: [], incidents: [], memories: [] };
  }
  // Real deployments, incidents, and memories are written by runs against a
  // connected repository. Until a run has happened there is genuinely nothing
  // to show, and saying so is the honest answer.
  return { deployments: [], incidents: [], memories: [] };
}

export async function requireWorkspaceData(nextPath = "/app"): Promise<WorkspaceData> {
  if (!isSupabaseConfigured()) {
    const context = await getLocalWorkspaceContext();
    if (!context) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
    const operational = await getLocalOperationalData(context.workspace.id);
    return { provider: "local", ...context, ...operational, githubAppConfigured: isGitHubAppConfigured(), schemaReady: true };
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);

  const { data: membership, error: membershipError } = await supabase
    .from("workspace_members")
    .select("role, workspace:workspaces(id,name,slug)")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();
  const workspaceValue = membership?.workspace as unknown;
  const workspace = (Array.isArray(workspaceValue) ? workspaceValue[0] : workspaceValue) as { id?: string; name?: string; slug?: string } | null;
  if (!workspace?.id) redirect("/login?error=Workspace%20setup%20is%20not%20complete");

  const projectResult = await supabase
    .from("projects")
    .select("id,name,service_name,repository_url")
    .eq("workspace_id", workspace.id)
    .limit(20);
  const installationResult = await supabase
    .from("github_installations")
    .select("github_installation_id,account_login,account_type,repository_selection,status,updated_at")
    .eq("workspace_id", workspace.id)
    .order("updated_at", { ascending: false });
  const repositoryResult = await supabase
    .from("github_repositories")
    .select("github_repository_id,installation_id,name,full_name,owner_login,html_url,default_branch,private,archived,sync_status,last_synced_at")
    .eq("workspace_id", workspace.id)
    .order("full_name");
  const fullName = String(user.user_metadata?.full_name || user.email?.split("@")[0] || "Operator");
  return {
    provider: "supabase",
    user: { id: user.id, email: user.email || "Signed-in operator", fullName },
    workspace: { id: workspace.id, name: workspace.name || `${fullName}'s workspace`, slug: workspace.slug || "workspace" },
    role: String(membership?.role || "owner"),
    projects: (projectResult.data || []) as WorkspaceProject[],
    ...workspaceActivity((repositoryResult.data || []).length > 0),
    githubAppConfigured: isGitHubAppConfigured(),
    githubInstallations: (installationResult.data || []).map((installation) => ({
      id: String(installation.github_installation_id),
      accountLogin: installation.account_login,
      accountType: installation.account_type,
      repositorySelection: installation.repository_selection,
      status: installation.status,
      updatedAt: new Date(installation.updated_at).getTime(),
    })),
    githubRepositories: (repositoryResult.data || []).map((repository) => ({
      id: String(repository.github_repository_id),
      installationId: repository.installation_id,
      name: repository.name,
      fullName: repository.full_name,
      ownerLogin: repository.owner_login,
      htmlUrl: repository.html_url,
      defaultBranch: repository.default_branch,
      private: repository.private,
      archived: repository.archived,
      syncStatus: repository.sync_status,
      lastSyncedAt: new Date(repository.last_synced_at).getTime(),
    })),
    schemaReady: !membershipError && !installationResult.error && !repositoryResult.error,
  };
}
