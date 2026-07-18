import { redirect } from "next/navigation";
import { ControlRoom } from "@/components/ControlRoom";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getMvpSession } from "@/lib/mvp-session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Control room · Atlas workspace" };

export default async function WorkspaceControlRoomPage() {
  if (!isSupabaseConfigured()) {
    const preview = await getMvpSession();
    return <ControlRoom workspaceMode identityLabel={preview?.email || "MVP operator"} />;
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/app/control-room");
  return <ControlRoom workspaceMode identityLabel={user.email || "Workspace operator"} />;
}
