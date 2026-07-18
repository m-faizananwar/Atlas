import { redirect } from "next/navigation";
import { ControlRoom } from "@/components/ControlRoom";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Control room · Atlas workspace" };

export default async function WorkspaceControlRoomPage() {
  if (!isSupabaseConfigured()) redirect("/login?next=/app/control-room");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/app/control-room");
  return <ControlRoom workspaceMode identityLabel={user.email || "Workspace operator"} />;
}
