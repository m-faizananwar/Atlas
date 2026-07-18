import { RepositoriesPage } from "@/components/workspace/workspace-pages";
import { requireWorkspaceData } from "@/lib/workspace";

export const dynamic = "force-dynamic";
export const metadata = { title: "Repositories · Atlas" };

export default async function Page() {
  return <RepositoriesPage data={await requireWorkspaceData("/app/repositories")} />;
}
