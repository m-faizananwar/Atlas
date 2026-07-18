import { ControlRoom } from "@/components/ControlRoom";
import { requireWorkspaceData } from "@/lib/workspace";

export const dynamic = "force-dynamic";
export const metadata = { title: "Control room · Atlas workspace" };

export default async function WorkspaceControlRoomPage() {
  const data = await requireWorkspaceData("/app/control-room");
  return <ControlRoom workspaceMode identityLabel={data.user.email} />;
}
