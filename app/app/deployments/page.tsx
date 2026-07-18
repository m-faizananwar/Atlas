import { DeploymentsPage } from "@/components/workspace/workspace-pages";
import { requireWorkspaceData } from "@/lib/workspace";

export const dynamic = "force-dynamic";
export const metadata = { title: "Deployments · Atlas" };

export default async function Page() {
  return <DeploymentsPage data={await requireWorkspaceData("/app/deployments")} />;
}
