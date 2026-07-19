import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireGitHubAppConfig } from "@/lib/github/config";
import { GITHUB_FLOW_COOKIE, sealGitHubFlow } from "@/lib/github/flow-token";
import { requireWorkspaceData } from "@/lib/workspace";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const workspace = await requireWorkspaceData("/app/repositories");
  let config;
  try {
    config = requireGitHubAppConfig();
  } catch {
    return NextResponse.redirect(new URL("/app/repositories?github=not-configured", request.url));
  }

  const state = randomBytes(24).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const callbackUrl = `${config.appUrl}/api/github/callback`;
  const authorize = new URL("https://github.com/login/oauth/authorize");
  authorize.searchParams.set("client_id", config.clientId);
  authorize.searchParams.set("redirect_uri", callbackUrl);
  authorize.searchParams.set("state", state);
  authorize.searchParams.set("code_challenge", challenge);
  authorize.searchParams.set("code_challenge_method", "S256");
  authorize.searchParams.set("prompt", "select_account");

  const response = NextResponse.redirect(authorize);
  response.cookies.set(GITHUB_FLOW_COOKIE, sealGitHubFlow({
    stage: "oauth",
    workspaceId: workspace.workspace.id,
    provider: workspace.provider,
    state,
    verifier,
    expiresAt: Date.now() + 10 * 60_000,
  }), {
    httpOnly: true,
    sameSite: "lax",
    secure: config.appUrl.startsWith("https://"),
    path: "/api/github",
    maxAge: 10 * 60,
  });
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
