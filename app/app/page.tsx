import { redirect } from "next/navigation";
import { WorkspaceHome } from "@/components/workspace/workspace-home";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getMvpSession } from "@/lib/mvp-session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Workspace · Atlas" };

export default async function WorkspacePage() {
  if (!isSupabaseConfigured()) {
    const preview = await getMvpSession();
    const fullName = preview?.fullName || "Atlas Operator";
    return (
      <WorkspaceHome
        email={preview?.email || "operator@atlas.local"}
        fullName={fullName}
        workspaceName={`${fullName}'s workspace`}
        role="operator"
        projects={[{
          id: "checkout-service-preview",
          name: "checkout-service",
          service_name: "checkout-service",
          repository_url: "Controlled synthetic target · release v2.8.0 staged",
        }]}
        schemaReady
        previewMode
      />
    );
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/app");

  const { data: membership, error: membershipError } = await supabase
    .from("workspace_members")
    .select("role, workspace:workspaces(id,name,slug)")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  const workspaceValue = membership?.workspace as unknown;
  const workspace = (Array.isArray(workspaceValue) ? workspaceValue[0] : workspaceValue) as { id?: string; name?: string; slug?: string } | null;
  let projects: Array<{ id: string; name: string; service_name?: string | null; repository_url?: string | null }> = [];
  if (workspace?.id) {
    const result = await supabase.from("projects").select("id,name,service_name,repository_url").eq("workspace_id", workspace.id).limit(6);
    projects = result.data || [];
  }

  const fullName = String(user.user_metadata?.full_name || user.email?.split("@")[0] || "Operator");
  return (
    <WorkspaceHome
      email={user.email || "Signed-in operator"}
      fullName={fullName}
      workspaceName={workspace?.name || `${fullName}'s workspace`}
      role={String(membership?.role || "owner")}
      projects={projects}
      schemaReady={!membershipError && Boolean(workspace?.id)}
    />
  );
}
