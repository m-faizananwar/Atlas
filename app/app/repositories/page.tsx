import { RepositoriesPage } from "@/components/workspace/workspace-pages";
import { RepoProofPatch } from "@/components/workspace/repo-proofpatch";
import { RepoAnalysis } from "@/components/workspace/repo-analysis";
import { RepoInfra } from "@/components/workspace/repo-infra";
import { RepoToolsHeader } from "@/components/workspace/repo-tools-header";
import { requireWorkspaceData } from "@/lib/workspace";
import { repoProofPatchEnabled } from "@/lib/runtime";

export const dynamic = "force-dynamic";
export const metadata = { title: "Repositories · Atlas" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ github?: string }>;
}) {
  const params = await searchParams;
  const data = await requireWorkspaceData("/app/repositories");
  return (
    <>
      <RepositoriesPage data={data} githubStatus={params.github} />
      <div className="mx-auto w-full max-w-5xl px-6 pb-10">
        <RepoToolsHeader />
        <RepoAnalysis repositories={data.githubRepositories ?? []} />
        <RepoInfra repositories={data.githubRepositories ?? []} />
        <RepoProofPatch
          repositories={data.githubRepositories ?? []}
          enabled={repoProofPatchEnabled()}
        />
      </div>
    </>
  );
}
