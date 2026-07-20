import "server-only";
import { createInstallationToken, revokeInstallationToken } from "@/lib/github/app";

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

export type RepoRelease = {
  id: string;
  /** Tag name as cut, e.g. "v1.4.0". */
  version: string;
  /** Release title where the team set one; falls back to the tag. */
  name: string;
  state: "published" | "prerelease" | "draft" | "tag";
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
    token = await createInstallationToken(input.installationId);

    const releases = await gh<GhRelease[]>(
      `https://api.github.com/repos/${input.fullName}/releases?per_page=${limit}`,
      token,
    );

    if (releases.length > 0) {
      return releases.map((release) => ({
        id: `gh-release-${release.id}`,
        version: release.tag_name,
        name: release.name?.trim() || release.tag_name,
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
      version: tag.name,
      name: tag.name,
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

/**
 * Releases across every connected repository, newest first.
 *
 * One repository failing — access revoked, rate limit, rename — must not blank
 * the whole page, so failures are dropped per repository and the rest render.
 */
export async function listWorkspaceReleases(
  repositories: Array<{ installationId: string; fullName: string }>,
  limit = 20,
): Promise<Array<RepoRelease & { fullName: string }>> {
  const perRepo = await Promise.all(
    repositories.map(async (repository) => {
      try {
        const releases = await listRepositoryReleases({
          installationId: repository.installationId,
          fullName: repository.fullName,
          limit,
        });
        return releases.map((release) => ({ ...release, fullName: repository.fullName }));
      } catch {
        return [];
      }
    }),
  );

  return perRepo
    .flat()
    .sort((a, b) => (b.publishedAt ?? 0) - (a.publishedAt ?? 0))
    .slice(0, limit);
}
