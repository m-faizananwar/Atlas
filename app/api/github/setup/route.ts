import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { getInstallation, getUserInstallationRepositories } from "@/lib/github/app";
import { GITHUB_FLOW_COOKIE, openGitHubFlow } from "@/lib/github/flow-token";
import { syncGitHubInstallation } from "@/lib/github/storage";
import { requireWorkspaceData } from "@/lib/workspace";

export const runtime = "nodejs";

function repositoriesUrl(message: string) {
  const base = process.env.APP_URL || "http://localhost:3000";
  return new URL(`/app/repositories?github=${encodeURIComponent(message)}`, base);
}

function clearFlow(response: NextResponse) {
  response.cookies.set(GITHUB_FLOW_COOKIE, "", { path: "/api/github", maxAge: 0, httpOnly: true, sameSite: "lax" });
}

export async function GET(request: NextRequest) {
  const workspace = await requireWorkspaceData("/app/repositories");
  const cookieStore = await cookies();
  const flow = openGitHubFlow(cookieStore.get(GITHUB_FLOW_COOKIE)?.value);
  const installationId = request.nextUrl.searchParams.get("installation_id");
  if (!flow || flow.stage !== "installation" || flow.workspaceId !== workspace.workspace.id || !flow.userToken || !installationId || !/^\d+$/.test(installationId)) {
    const response = NextResponse.redirect(repositoriesUrl("invalid-installation"));
    clearFlow(response);
    return response;
  }

  try {
    // This user-token request proves that the signed-in GitHub user can access
    // the installation. Never trust installation_id from the setup URL alone.
    const repositories = await getUserInstallationRepositories(flow.userToken, installationId);
    const installation = await getInstallation(installationId);
    await syncGitHubInstallation({
      provider: workspace.provider,
      workspaceId: workspace.workspace.id,
      userId: workspace.user.id,
      installation,
      repositories,
    });
    const response = NextResponse.redirect(repositoriesUrl("connected"));
    clearFlow(response);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch {
    const response = NextResponse.redirect(repositoriesUrl("sync-failed"));
    clearFlow(response);
    return response;
  }
}
