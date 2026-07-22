import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ACTIVE_WORKSPACE_COOKIE } from "@/lib/auth/constants";
import {
  getLocalAccountContext,
  getLocalOperationalData,
  getLocalWorkspaceContext,
  setLocalActiveWorkspace,
} from "@/lib/auth/local";
import { readWorkspaceActivity } from "@/lib/workspace-records";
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
  workspaces: Array<{ id: string; name: string; slug: string; role: string }>;
  role: string;
  projects: WorkspaceProject[];
  deployments: Array<{ id: string; version: string; status: string; risk: number | null; commitSha: string | null; createdAt: number; environment?: string | null }>;
  incidents: Array<{ id: string; title: string; status: string; severity: string; rootCause: string; createdAt: number }>;
  memories: Array<{ id: string; title: string; summary: string; evidenceCount: number; confidence: number; createdAt: number }>;
  githubAppConfigured: boolean;
  githubInstallations: Array<{ id: string; accountLogin: string; accountType: string; repositorySelection: string; status: string; updatedAt: number }>;
  githubRepositories: Array<{ id: string; installationId: string; name: string; fullName: string; ownerLogin: string; htmlUrl: string; defaultBranch: string; private: boolean; archived: boolean; syncStatus: string; lastSyncedAt: number }>;
  schemaReady: boolean;
};

export type AccountContext = {
  provider: "local" | "supabase";
  user: { id: string; email: string; fullName: string };
  workspaces: Array<{ id: string; name: string; slug: string; role: string }>;
  githubAppConfigured: boolean;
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
 *
 * Both branches then returned empty regardless, behind a comment describing an
 * ingestion path that was never built — so the pages stayed blank even once
 * runs had happened. Incidents and memories are now read from whichever store
 * backs the account.
 *
 * `deployments` stays empty deliberately: Atlas has no deployment pipeline, and
 * /app/deployments reads release history straight from GitHub instead.
 */
async function workspaceActivity(provider: "local" | "supabase", workspaceId: string) {
  const { incidents, memories } = await readWorkspaceActivity(provider, workspaceId);
  return { deployments: [], incidents, memories };
}

export async function requireAccountContext(nextPath = "/app"): Promise<AccountContext> {
  if (!isSupabaseConfigured()) {
    const account = await getLocalAccountContext();
    if (!account) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
    return { provider: "local", ...account, githubAppConfigured: isGitHubAppConfigured() };
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  const { data: memberships } = await supabase
    .from("workspace_members")
    .select("role, workspace:workspaces(id,name,slug)")
    .eq("user_id", user.id);
  const fullName = String(user.user_metadata?.full_name || user.email?.split("@")[0] || "Operator");
  const workspaces = (memberships || []).flatMap((membership) => {
    const value = membership.workspace as unknown;
    const workspace = (Array.isArray(value) ? value[0] : value) as { id?: string; name?: string; slug?: string } | null;
    return workspace?.id ? [{
      id: workspace.id,
      name: workspace.name || "Repository workspace",
      slug: workspace.slug || "workspace",
      role: String(membership.role || "viewer"),
    }] : [];
  });
  return {
    provider: "supabase",
    user: { id: user.id, email: user.email || "Signed-in operator", fullName },
    workspaces,
    githubAppConfigured: isGitHubAppConfigured(),
  };
}

export async function setActiveWorkspace(workspaceId: string) {
  const account = await requireAccountContext("/app");
  if (!account.workspaces.some((workspace) => workspace.id === workspaceId)) return false;
  if (account.provider === "local") return setLocalActiveWorkspace(workspaceId);
  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_WORKSPACE_COOKIE, workspaceId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.APP_URL?.startsWith("https://") ?? false,
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return true;
}

export async function requireWorkspaceData(nextPath = "/app"): Promise<WorkspaceData> {
  const account = await requireAccountContext(nextPath);
  if (account.workspaces.length === 0) redirect("/app/onboarding");
  const cookieStore = await cookies();
  const requestedWorkspaceId = cookieStore.get(ACTIVE_WORKSPACE_COOKIE)?.value;

  if (account.provider === "local") {
    const context = await getLocalWorkspaceContext();
    if (!context) redirect("/app/onboarding");
    const operational = await getLocalOperationalData(context.workspace.id);
    return {
      provider: "local",
      ...context,
      workspaces: account.workspaces,
      ...operational,
      githubAppConfigured: account.githubAppConfigured,
      schemaReady: true,
    };
  }

  const supabase = await createClient();

  // Choose the active workspace. A valid cookie always wins. Otherwise —
  // typically a fresh login on a new device, where the cookie is absent —
  // prefer a workspace that actually has a connected repository over an empty
  // one, instead of an arbitrary "first". A user with a repo workspace and a
  // bare starter workspace would otherwise land on the empty one and think
  // their data was lost; it is simply on the other workspace.
  let activeWorkspace =
    account.workspaces.find((workspace) => workspace.id === requestedWorkspaceId) ?? null;
  if (!activeWorkspace && account.workspaces.length > 1) {
    const { data: reposByWorkspace } = await supabase
      .from("github_repositories")
      .select("workspace_id")
      .in(
        "workspace_id",
        account.workspaces.map((workspace) => workspace.id),
      )
      .eq("sync_status", "active");
    const withRepo = new Set((reposByWorkspace || []).map((row) => String(row.workspace_id)));
    activeWorkspace = account.workspaces.find((workspace) => withRepo.has(workspace.id)) ?? null;
  }
  activeWorkspace = activeWorkspace ?? account.workspaces[0];
  const user = account.user;
  const { data: membership, error: membershipError } = await supabase
    .from("workspace_members")
    .select("role, workspace:workspaces(id,name,slug)")
    .eq("user_id", user.id)
    .eq("workspace_id", activeWorkspace.id)
    .maybeSingle();
  const workspaceValue = membership?.workspace as unknown;
  const workspace = (Array.isArray(workspaceValue) ? workspaceValue[0] : workspaceValue) as { id?: string; name?: string; slug?: string } | null;
  if (!workspace?.id) redirect("/app/onboarding");

  const projectResult = await supabase
    .from("projects")
    .select("id,name,service_name,repository_url")
    .eq("workspace_id", workspace.id)
    .limit(20);
  const installationResult = await supabase
    .from("github_installations")
    // `id` is the internal UUID; `github_installation_id` is the numeric ID
    // GitHub's API actually needs. github_repositories.installation_id is a
    // foreign key to the former, so both are required to resolve one to the
    // other below.
    .select("id,github_installation_id,account_login,account_type,repository_selection,status,updated_at")
    .eq("workspace_id", workspace.id)
    .order("updated_at", { ascending: false });
  const repositoryResult = await supabase
    .from("github_repositories")
    .select("github_repository_id,installation_id,name,full_name,owner_login,html_url,default_branch,private,archived,sync_status,last_synced_at")
    .eq("workspace_id", workspace.id)
    .order("full_name");

  // Map each installation's internal UUID to its numeric GitHub ID. The
  // repository row stores the UUID; every GitHub API call (installation
  // tokens, deployments, releases) needs the number. Passing the UUID makes
  // GitHub return 404, which listWorkspaceReleases swallows per-repository —
  // so the deployments page showed "no releases" for a repo with real
  // deployments, with no error surfaced. The local provider stores the numeric
  // ID directly and never hit this.
  const installationNumericId = new Map<string, string>(
    (installationResult.data || []).map((installation) => [
      String(installation.id),
      String(installation.github_installation_id),
    ]),
  );
  return {
    provider: "supabase",
    user,
    workspace: { id: workspace.id, name: workspace.name || "Repository workspace", slug: workspace.slug || "workspace" },
    workspaces: account.workspaces,
    role: String(membership?.role || "owner"),
    projects: (projectResult.data || []) as WorkspaceProject[],
    ...(await workspaceActivity("supabase", workspace.id)),
    githubAppConfigured: account.githubAppConfigured,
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
      // Resolve the UUID FK to the numeric GitHub installation ID. Fall back to
      // the raw value only if the join is somehow missing; a stale or missing
      // value is then re-resolved against GitHub when a token is minted (see
      // createInstallationTokenForRepo), which is the only authority on which
      // installation is currently live.
      installationId:
        installationNumericId.get(String(repository.installation_id)) ??
        String(repository.installation_id),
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
