import { WorkspaceHome } from "@/components/workspace/workspace-home";
import { requireWorkspaceData } from "@/lib/workspace";

export const dynamic = "force-dynamic";
export const metadata = { title: "Workspace · Atlas" };

export default async function WorkspacePage() {
  const data = await requireWorkspaceData("/app");
  return <WorkspaceHome data={data} />;
}
