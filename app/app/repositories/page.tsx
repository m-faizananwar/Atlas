import { RepositoriesPage } from "@/components/workspace/workspace-pages";
import { requireWorkspaceData } from "@/lib/workspace";

export const dynamic = "force-dynamic";
export const metadata = { title: "Repositories · Atlas" };

export default async function Page({ searchParams }: { searchParams: Promise<{ github?: string }> }) {
  const params = await searchParams;
  return <RepositoriesPage data={await requireWorkspaceData("/app/repositories")} githubStatus={params.github} />;
}
