import { IncidentsPage } from "@/components/workspace/workspace-pages";
import { requireWorkspaceData } from "@/lib/workspace";

export const dynamic = "force-dynamic";
export const metadata = { title: "Incidents · Atlas" };

export default async function Page() {
  return <IncidentsPage data={await requireWorkspaceData("/app/incidents")} />;
}
