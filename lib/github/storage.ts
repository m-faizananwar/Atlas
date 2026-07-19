import "server-only";

import {
  applyLocalGitHubRepositoryChange,
  claimLocalGitHubDelivery,
  releaseLocalGitHubDelivery,
  syncLocalGitHubInstallation,
  updateLocalGitHubInstallationState,
} from "@/lib/auth/local";
import type { GitHubInstallation, GitHubRepository } from "@/lib/github/app";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function syncGitHubInstallation(input: {
  provider: "local" | "supabase";
  workspaceId: string;
  userId: string;
  installation: GitHubInstallation;
  repositories: GitHubRepository[];
}) {
  if (input.provider === "local") {
    syncLocalGitHubInstallation({
      workspaceId: input.workspaceId,
      installation: input.installation,
      repositories: input.repositories,
      installedBy: input.userId,
    });
    return;
  }

  const supabase = await createClient();
  const now = new Date().toISOString();
  const { data: installationRow, error: installationError } = await supabase
    .from("github_installations")
    .upsert({
      workspace_id: input.workspaceId,
      github_installation_id: input.installation.id,
      account_id: input.installation.accountId,
      account_login: input.installation.accountLogin,
      account_type: input.installation.accountType,
      repository_selection: input.installation.repositorySelection,
      permissions: input.installation.permissions,
      status: "active",
      installed_by: input.userId,
      updated_at: now,
      uninstalled_at: null,
    }, { onConflict: "github_installation_id" })
    .select("id")
    .single();
  if (installationError || !installationRow) throw new Error("Atlas could not persist the GitHub installation. Apply the GitHub migration first.");

  if (input.repositories.length > 0) {
    const { error } = await supabase.from("github_repositories").upsert(
      input.repositories.map((repository) => ({
        workspace_id: input.workspaceId,
        installation_id: installationRow.id,
        github_repository_id: repository.id,
        name: repository.name,
        full_name: repository.fullName,
        owner_login: repository.ownerLogin,
        html_url: repository.htmlUrl,
        default_branch: repository.defaultBranch,
        private: repository.private,
        archived: repository.archived,
        sync_status: "active",
        last_synced_at: now,
      })),
      { onConflict: "github_repository_id" },
    );
    if (error) throw new Error("Atlas could not persist the repositories selected in GitHub.");
  }
  const activeIds = input.repositories.map((repository) => repository.id);
  let removedQuery = supabase.from("github_repositories")
    .update({ sync_status: "removed", last_synced_at: now })
    .eq("installation_id", installationRow.id);
  if (activeIds.length > 0) removedQuery = removedQuery.not("github_repository_id", "in", `(${activeIds.join(",")})`);
  await removedQuery;
}

export async function claimGitHubDelivery(deliveryId: string, eventName: string) {
  if (!isSupabaseConfigured()) return claimLocalGitHubDelivery(deliveryId, eventName);
  const admin = createAdminClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY is required for hosted GitHub webhooks.");
  const { error } = await admin.from("github_webhook_deliveries").insert({ delivery_id: deliveryId, event_name: eventName });
  if (!error) return true;
  if (error.code === "23505") return false;
  throw new Error(`Could not record GitHub webhook delivery: ${error.message}`);
}

export async function releaseGitHubDelivery(deliveryId: string) {
  if (!isSupabaseConfigured()) {
    releaseLocalGitHubDelivery(deliveryId);
    return;
  }
  const admin = createAdminClient();
  if (!admin) return;
  await admin.from("github_webhook_deliveries").delete().eq("delivery_id", deliveryId);
}

export async function updateGitHubInstallationState(installationId: string, status: "active" | "suspended" | "uninstalled") {
  if (!isSupabaseConfigured()) return updateLocalGitHubInstallationState(installationId, status);
  const admin = createAdminClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY is required for hosted GitHub webhooks.");
  const now = new Date().toISOString();
  const { data } = await admin.from("github_installations")
    .update({ status, updated_at: now, uninstalled_at: status === "uninstalled" ? now : null })
    .eq("github_installation_id", installationId)
    .select("id")
    .maybeSingle();
  if (data && status === "uninstalled") {
    await admin.from("github_repositories")
      .update({ sync_status: "uninstalled", last_synced_at: now })
      .eq("installation_id", data.id);
  }
  return Boolean(data);
}

export async function applyGitHubRepositoryChange(input: {
  installationId: string;
  added: GitHubRepository[];
  removedIds: string[];
}) {
  if (!isSupabaseConfigured()) return applyLocalGitHubRepositoryChange(input);
  const admin = createAdminClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY is required for hosted GitHub webhooks.");
  const { data: installation } = await admin.from("github_installations")
    .select("id,workspace_id")
    .eq("github_installation_id", input.installationId)
    .maybeSingle();
  if (!installation) return false;
  const now = new Date().toISOString();
  if (input.added.length > 0) {
    await admin.from("github_repositories").upsert(input.added.map((repository) => ({
      workspace_id: installation.workspace_id,
      installation_id: installation.id,
      github_repository_id: repository.id,
      name: repository.name,
      full_name: repository.fullName,
      owner_login: repository.ownerLogin,
      html_url: repository.htmlUrl,
      default_branch: repository.defaultBranch,
      private: repository.private,
      archived: repository.archived,
      sync_status: "active",
      last_synced_at: now,
    })), { onConflict: "github_repository_id" });
  }
  if (input.removedIds.length > 0) {
    await admin.from("github_repositories")
      .update({ sync_status: "removed", last_synced_at: now })
      .eq("installation_id", installation.id)
      .in("github_repository_id", input.removedIds);
  }
  await admin.from("github_installations").update({ status: "active", updated_at: now }).eq("id", installation.id);
  return true;
}
