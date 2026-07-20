import "server-only";
import type { RepoRelease } from "@/lib/github/releases";
import { recordRunOutcome } from "@/lib/workspace-records";

/**
 * Turn failed deployments into workspace incidents.
 *
 * Vercel, Netlify, Heroku and GitHub Actions all report deployment status back
 * to GitHub, so a failed production deploy is already visible through the
 * GitHub App the user authorised. Atlas needs no second credential, no
 * provider-specific token in an environment file, and nothing to rotate — the
 * integration that is already installed carries the signal.
 *
 * That matters beyond convenience: asking every user to paste a hosting
 * provider's API token into a config file is a demo, not a product. Reading it
 * through GitHub works for every provider that reports there, which is all the
 * common ones.
 *
 * A failed deploy is a real incident on real code: a real commit, a real
 * environment, a real failure reported by the platform that tried to ship it.
 * Nothing here is synthetic.
 *
 * What this does NOT cover: runtime behaviour. Latency, error rates and logs
 * never reach GitHub, so Atlas cannot see a service that deployed fine and then
 * degraded. That needs the provider's own telemetry and is a separate problem.
 */

/** Deployment states that represent a failure worth recording. */
const FAILED = new Set(["failure", "error"]);

export type DeploymentIncidentResult = {
  recorded: number;
  failed: number;
};

export async function syncDeploymentIncidents(input: {
  provider: "local" | "supabase";
  workspaceId: string;
  releases: Array<RepoRelease & { fullName: string }>;
}): Promise<DeploymentIncidentResult> {
  const failures = input.releases.filter(
    (release) => release.source === "deployment" && FAILED.has(release.state),
  );
  if (failures.length === 0) return { recorded: 0, failed: 0 };

  let recorded = 0;
  for (const failure of failures) {
    const environment = failure.environment || "unknown environment";
    const stored = await recordRunOutcome({
      provider: input.provider,
      workspaceId: input.workspaceId,
      outcome: {
        // The deployment id makes this idempotent: re-reading the same failed
        // deployment on every page load updates one row rather than producing
        // a new incident each time the operator opens the page.
        runId: failure.id,
        title: `Deployment failed · ${failure.fullName} · ${environment}`,
        severity: "deploy-failure",
        // Open, not recovered. Atlas did not fix this and must not imply it
        // did; a later successful deploy of the same ref is what resolves it,
        // and Atlas does not currently track that linkage.
        status: "open",
        rootCause: `${failure.state === "error" ? "Errored" : "Failed"} deploying ${
          failure.commitSha ? `commit ${failure.commitSha}` : failure.version
        } to ${environment}. Reported to GitHub by the deployment platform.`,
        // No memory. A memory is a lesson from a verified repair; a failure
        // nobody has fixed teaches nothing, and storing it would let a later
        // run retrieve a "pattern" with no resolution attached.
        memory: null,
        startedAt: failure.publishedAt ?? Date.now(),
      },
    });
    if (stored) recorded += 1;
  }

  return { recorded, failed: failures.length };
}
