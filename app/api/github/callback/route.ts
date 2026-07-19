import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { exchangeOAuthCode, getGitHubUser } from "@/lib/github/app";
import { requireGitHubAppConfig } from "@/lib/github/config";
import { GITHUB_FLOW_COOKIE, openGitHubFlow, sealGitHubFlow } from "@/lib/github/flow-token";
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
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  if (!flow || flow.stage !== "oauth" || flow.workspaceId !== workspace.workspace.id || !code || !state || state !== flow.state || !flow.verifier) {
    const response = NextResponse.redirect(repositoriesUrl("invalid-flow"));
    clearFlow(response);
    return response;
  }

  try {
    const config = requireGitHubAppConfig();
    const userToken = await exchangeOAuthCode(code, flow.verifier);
    const githubUser = await getGitHubUser(userToken);
    const response = NextResponse.redirect(`https://github.com/apps/${config.appSlug}/installations/new`);
    response.cookies.set(GITHUB_FLOW_COOKIE, sealGitHubFlow({
      stage: "installation",
      workspaceId: workspace.workspace.id,
      provider: workspace.provider,
      userToken,
      githubUserId: String(githubUser.id),
      githubLogin: githubUser.login,
      expiresAt: Date.now() + 15 * 60_000,
    }), {
      httpOnly: true,
      sameSite: "lax",
      secure: config.appUrl.startsWith("https://"),
      path: "/api/github",
      maxAge: 15 * 60,
    });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch {
    const response = NextResponse.redirect(repositoriesUrl("oauth-failed"));
    clearFlow(response);
    return response;
  }
}
