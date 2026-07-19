"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { updateLocalWorkspace } from "@/lib/auth/local";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export type WorkspaceActionState = {
  status: "idle" | "success" | "error";
  message?: string;
};

const settingsSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your name.").max(80),
  workspaceName: z.string().trim().min(2, "Enter a workspace name.").max(80),
});

export async function updateWorkspaceSettings(
  _previous: WorkspaceActionState,
  formData: FormData,
): Promise<WorkspaceActionState> {
  const parsed = settingsSchema.safeParse({
    fullName: String(formData.get("fullName") || ""),
    workspaceName: String(formData.get("workspaceName") || ""),
  });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message };

  if (!isSupabaseConfigured()) {
    if (!(await updateLocalWorkspace(parsed.data))) return { status: "error", message: "Your session expired. Sign in again." };
  } else {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { status: "error", message: "Your session expired. Sign in again." };
    const { data: membership } = await supabase
      .from("workspace_members")
      .select("workspace_id,role")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle();
    if (!membership || membership.role !== "owner") return { status: "error", message: "Only workspace owners can change these settings." };
    const profileResult = await supabase.from("profiles").update({ full_name: parsed.data.fullName }).eq("id", user.id);
    const workspaceResult = await supabase.from("workspaces").update({ name: parsed.data.workspaceName }).eq("id", membership.workspace_id);
    if (profileResult.error || workspaceResult.error) return { status: "error", message: "We couldn’t save those settings." };
  }

  revalidatePath("/app", "layout");
  return { status: "success", message: "Workspace settings saved." };
}
