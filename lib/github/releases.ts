import "server-only";
import { createInstallationTokenForRepo, revokeInstallationToken } from "@/lib/github/app";

/**
 * Release history, read from the repositories the operator authorised.
 *
 * The Deployments page previously rendered an empty array on every path — the
 * table existed, nothing ever wrote to it, and the comment described an
 * ingestion path that was never built. Rather than invent a deployment
 * pipeline, Atlas reports what the repository already knows: the releases and
 * tags the team actually cut.
 *
 * This is deliberately read-only. Atlas does not create, promote, or roll back
 * a release; it observes the ones GitHub already records. Everything shown is
 * attributable to a specific tag and commit that the operator can verify on
 * GitHub, which is the same standard the proof gate holds itself to.
 *
 * Two things are pointedly absent:
 *
 * A release tag is not a deployment. A tag says a version was cut, not that it
 * reached production. Atlas has no signal for the latter and does not claim
 * one — `state` distinguishes a draft and a prerelease from a published
 * release, and stops there.
 *
 * There is no risk score. `local_deployments.risk` exists because the seeded
 * scenario had one, but a tag carries nothing from which risk could be
 * derived. Deriving a number here would be fabrication in the one place the
 * product asks to be trusted. Risk stays null until Release Commander has
 * actually analysed that ref.
 */

const API_VERSION = "2022-11-28";

/**
 * Where a row came from. Shown in the UI, because the three sources answer
 * genuinely different questions and conflating them is how a release tag ends
 * up being read as a production deploy.
 *
 *  - `deployment` — a GitHub Deployment. A real deploy with a lifecycle
 *    (queued → in_progress → success/failure), an environment, and a full SHA.
 *    This is the only source that reports whether something actually shipped.
 *  - `release` / `tag` — a version was cut. Says nothing about deployment.
 */
export type ReleaseSource = "deployment" | "release" | "tag";

export type RepoRelease = {
  id: string;
  source: ReleaseSource;
  /** Tag name as cut, e.g. "v1.4.0". */
  version: string;
  /** Release title where the team set one; falls back to the tag. */
  name: string;
  /** Deployment target ("production", "preview") — deployments only. */
  environment: string | null;
  state:
    | "published"
    | "prerelease"
    | "draft"
    | "tag"
    // GitHub deployment states, passed through rather than remapped.
    | "success"
    | "failure"
    | "error"
    | "in_progress"
    | "queued"
    | "pending"
    | "inactive";
  /** Short SHA the tag points at, or null when GitHub did not resolve one. */
  commitSha: string | null;
  /** Publication time in ms, or null for a draft that was never published. */
  publishedAt: number | null;
  htmlUrl: string;
  author: string | null;
  /**
   * Null unless Release Commander analysed this ref. Never inferred from the
   * tag — see the note above.
   */
  risk: number | null;
};

type GhRelease = {
  id: number;
  tag_name: string;
  name: string | null;
  draft: boolean;
  prerelease: boolean;
  published_at: string | null;
  html_url: string;
  target_commitish: string | null;
  author: { login: string } | null;
};

type GhTag = {
  name: string;
  commit: { sha: string };
};

async function gh<T>(url: string, token: string): Promise<T> {
  const response = await fetch(url, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": API_VERSION,
      "User-Agent": "atlas-build-week",
    },
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`GitHub API ${response.status}: ${detail.slice(0, 300)}`);
  }
  return response.json() as Promise<T>;
}

function shortSha(sha: string | null): string | null {
  if (!sha) return null;
  // target_commitish is a branch name on some releases, not a SHA. Only shorten
  // what is actually a commit, so a branch name is never displayed as "commit".
  return /^[0-9a-f]{40}$/i.test(sha) ? sha.slice(0, 7) : null;
}

type GhDeployment = {
  id: number;
  sha: string;
  ref: string;
  task: string;
  environment: string;
  created_at: string;
  creator: { login: string } | null;
};

type GhDeploymentStatus = {
  state: string;
  created_at: string;
  environment_url: string | null;
  description: string | null;
};

const DEPLOYMENT_STATES = new Set([
  "success",
  "failure",
  "error",
  "in_progress",
  "queued",
  "pending",
  "inactive",
]);

/**
 * Deployments for one repository, newest first.
 *
 * This is the source that can actually answer "did it ship". A GitHub
 * Deployment carries an environment, the exact SHA, and a status timeline —
 * queued, in_progress, then success or failure. Anything that deploys through
 * GitHub (Actions, Vercel, Netlify, Heroku, most CD tooling) records one.
 *
 * Current state lives on a separate endpoint, so this costs one request per
 * deployment. That is an N+1 and the reason `limit` is deliberately small: ten
 * deployments is eleven requests, which is nothing against an installation
 * token's budget, whereas a hundred would be a rate-limit problem for a page
 * that renders on every visit.
 *
 * A deployment whose status cannot be read is reported as "pending" rather
 * than dropped — it exists, and hiding it would under-report what shipped.
 */
export async function listRepositoryDeployments(input: {
  token: string;
  fullName: string;
  limit?: number;
}): Promise<RepoRelease[]> {
  const limit = Math.min(input.limit ?? 10, 20);
  const deployments = await gh<GhDeployment[]>(
    `https://api.github.com/repos/${input.fullName}/deployments?per_page=${limit}`,
    input.token,
  );

  return Promise.all(
    deployments.map(async (deployment) => {
      let state: RepoRelease["state"] = "pending";
      let environmentUrl: string | null = null;
      try {
        const statuses = await gh<GhDeploymentStatus[]>(
          `https://api.github.com/repos/${input.fullName}/deployments/${deployment.id}/statuses?per_page=1`,
          input.token,
        );
        const latest = statuses[0];
        if (latest && DEPLOYMENT_STATES.has(latest.state)) {
          state = latest.state as RepoRelease["state"];
          environmentUrl = latest.environment_url || null;
        }
      } catch {
        // Keep the deployment, report the state as unknown-pending.
      }

      return {
        id: `gh-deployment-${deployment.id}`,
        source: "deployment" as const,
        version: deployment.ref,
        name: deployment.ref,
        environment: deployment.environment,
        state,
        commitSha: shortSha(deployment.sha),
        publishedAt: Date.parse(deployment.created_at),
        htmlUrl:
          environmentUrl ||
          `https://github.com/${input.fullName}/deployments/${encodeURIComponent(deployment.environment)}`,
        author: deployment.creator?.login ?? null,
        risk: null,
      };
    }),
  );
}

/**
 * Releases for one repository, newest first.
 *
 * Falls back to tags when a repository has no GitHub Releases — plenty of
 * teams tag without ever cutting a release, and an empty page would misreport
 * that as "nothing shipped". Tags carry no author or publication time, so
 * those come back null rather than guessed.
 */
export async function listRepositoryReleases(input: {
  installationId: string;
  fullName: string;
  limit?: number;
}): Promise<RepoRelease[]> {
  const limit = input.limit ?? 20;
  let token: string | null = null;
  try {
    token = await createInstallationTokenForRepo(input.installationId, input.fullName);

    // Deployments first — the only source that reports whether something
    // actually shipped. Most repositories have none, which is why the release
    // and tag paths below remain.
    const deployments = await listRepositoryDeployments({
      token,
      fullName: input.fullName,
      limit: 10,
    });
    if (deployments.length > 0) return deployments;

    const releases = await gh<GhRelease[]>(
      `https://api.github.com/repos/${input.fullName}/releases?per_page=${limit}`,
      token,
    );

    if (releases.length > 0) {
      return releases.map((release) => ({
        id: `gh-release-${release.id}`,
        source: "release" as const,
        version: release.tag_name,
        name: release.name?.trim() || release.tag_name,
        environment: null,
        state: release.draft ? "draft" : release.prerelease ? "prerelease" : "published",
        commitSha: shortSha(release.target_commitish),
        publishedAt: release.published_at ? Date.parse(release.published_at) : null,
        htmlUrl: release.html_url,
        author: release.author?.login ?? null,
        risk: null,
      }));
    }

    const tags = await gh<GhTag[]>(
      `https://api.github.com/repos/${input.fullName}/tags?per_page=${limit}`,
      token,
    );

    return tags.map((tag) => ({
      id: `gh-tag-${input.fullName}-${tag.name}`,
      source: "tag" as const,
      version: tag.name,
      name: tag.name,
      environment: null,
      state: "tag" as const,
      commitSha: shortSha(tag.commit.sha),
      publishedAt: null,
      htmlUrl: `https://github.com/${input.fullName}/releases/tag/${encodeURIComponent(tag.name)}`,
      author: null,
      risk: null,
    }));
  } finally {
    // The token outlives this request otherwise; a read is not a reason to
    // leave repository-scoped credentials valid.
    if (token) await revokeInstallationToken(token).catch(() => {});
  }
}

export type WorkspaceReleases = {
  releases: Array<RepoRelease & { fullName: string }>;
  /** Repositories whose fetch threw, with the reason. Non-empty means the
   *  empty list is at least partly an error, not a genuinely untagged repo. */
  errors: Array<{ fullName: string; message: string }>;
};

/**
 * Releases across every connected repository, newest first.
 *
 * One repository failing — access revoked, rate limit, rename, a bad
 * installation ID — must not blank the whole page, so failures are isolated per
 * repository. But they are no longer silently discarded: a swallowed failure is
 * exactly what made the deployments page report "no releases" for a repository
 * that had ten real deployments, with nothing to tell the operator it was an
 * error rather than an empty repo. The caller gets the failures back and can
 * say so.
 */
export async function listWorkspaceReleases(
  repositories: Array<{ installationId: string; fullName: string }>,
  limit = 20,
): Promise<WorkspaceReleases> {
  const errors: Array<{ fullName: string; message: string }> = [];
  const perRepo = await Promise.all(
    repositories.map(async (repository) => {
      try {
        const releases = await listRepositoryReleases({
          installationId: repository.installationId,
          fullName: repository.fullName,
          limit,
        });
        return releases.map((release) => ({ ...release, fullName: repository.fullName }));
      } catch (error) {
        errors.push({
          fullName: repository.fullName,
          message: error instanceof Error ? error.message : "Unknown error",
        });
        return [];
      }
    }),
  );

  return {
    releases: perRepo
      .flat()
      .sort((a, b) => (b.publishedAt ?? 0) - (a.publishedAt ?? 0))
      .slice(0, limit),
    errors,
  };
}
