import { MemoryPage } from "@/components/workspace/workspace-pages";
import { requireWorkspaceData } from "@/lib/workspace";

export const dynamic = "force-dynamic";
export const metadata = { title: "Engineering memory · Atlas" };

export default async function Page() {
  return <MemoryPage data={await requireWorkspaceData("/app/memory")} />;
}
