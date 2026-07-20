import { requireWorkspaceData } from "@/lib/workspace";
import { rejectCrossOriginMutation } from "@/lib/http-security";
import { chatWithMemory } from "@/lib/agents/memory-chat";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Ask Engineering Memory a question about a connected repository.
 *
 * Authenticated and workspace-scoped: the repository must be one this workspace
 * connected, and the GitHub reads happen through that workspace's own
 * installation token. A signed-out or cross-repository request is refused
 * before any model call is made.
 */
export async function POST(request: Request) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) return rejected;

  let workspace;
  try {
    workspace = await requireWorkspaceData("/app/memory");
  } catch {
    return Response.json({ ok: false, error: "Sign in required." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    fullName?: string;
    question?: string;
  } | null;

  const question = body?.question?.trim();
  if (!question) {
    return Response.json({ ok: false, error: "A question is required." }, { status: 400 });
  }
  if (question.length > 2000) {
    return Response.json({ ok: false, error: "Question is too long." }, { status: 400 });
  }

  const connected = workspace.githubRepositories?.find(
    (repo) => repo.fullName === body?.fullName,
  );
  if (!connected) {
    return Response.json(
      { ok: false, error: "That repository is not connected to this workspace." },
      { status: 403 },
    );
  }

  try {
    const result = await chatWithMemory({
      workspaceId: workspace.workspace.id,
      provider: workspace.provider,
      installationId: connected.installationId,
      fullName: connected.fullName,
      defaultBranch: connected.defaultBranch || "main",
      question,
    });
    return Response.json({ ok: true, ...result });
  } catch (error) {
    return Response.json(
      { ok: false, error: error instanceof Error ? error.message : "Chat failed." },
      { status: 500 },
    );
  }
}
