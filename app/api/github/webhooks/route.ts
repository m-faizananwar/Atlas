import { NextRequest, NextResponse } from "next/server";
import { mapGitHubRepository, type GitHubRepository } from "@/lib/github/app";
import { githubAppConfig } from "@/lib/github/config";
import { applyGitHubRepositoryChange, claimGitHubDelivery, releaseGitHubDelivery, updateGitHubInstallationState } from "@/lib/github/storage";
import { verifyGitHubWebhook } from "@/lib/github/webhook";

export const runtime = "nodejs";

type InstallationPayload = {
  action: string;
  installation: { id: number | string };
};

type RepositoryPayload = InstallationPayload & {
  repositories_added?: Parameters<typeof mapGitHubRepository>[0][];
  repositories_removed?: Array<{ id: number | string }>;
};

export async function POST(request: NextRequest) {
  const config = githubAppConfig();
  if (!config) return NextResponse.json({ error: "GitHub App is not configured." }, { status: 503 });
  const rawBody = await request.text();
  if (!verifyGitHubWebhook(rawBody, request.headers.get("x-hub-signature-256"), config.webhookSecret)) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  const eventName = request.headers.get("x-github-event") || "unknown";
  const deliveryId = request.headers.get("x-github-delivery");
  if (!deliveryId) return NextResponse.json({ error: "Missing delivery identifier." }, { status: 400 });

  try {
    if (!(await claimGitHubDelivery(deliveryId, eventName))) return NextResponse.json({ ok: true, duplicate: true });
    const payload = JSON.parse(rawBody) as InstallationPayload | RepositoryPayload;
    const installationId = String(payload.installation?.id || "");
    if (!installationId) return NextResponse.json({ ok: true, ignored: true });

    if (eventName === "installation") {
      if (payload.action === "deleted") await updateGitHubInstallationState(installationId, "uninstalled");
      if (payload.action === "suspend") await updateGitHubInstallationState(installationId, "suspended");
      if (payload.action === "unsuspend") await updateGitHubInstallationState(installationId, "active");
    }

    if (eventName === "installation_repositories") {
      const repositoryPayload = payload as RepositoryPayload;
      const added: GitHubRepository[] = (repositoryPayload.repositories_added || []).map(mapGitHubRepository);
      const removedIds = (repositoryPayload.repositories_removed || []).map((repository) => String(repository.id));
      await applyGitHubRepositoryChange({ installationId, added, removedIds });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    await releaseGitHubDelivery(deliveryId);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Webhook processing failed." }, { status: 500 });
  }
}
