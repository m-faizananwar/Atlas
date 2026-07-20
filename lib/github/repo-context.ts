import "server-only";

/**
 * Read-only repository history — commits and pull requests — for the
 * Engineering Memory agent to ground its answers in.
 *
 * Everything here is fetched live through the installation token the workspace
 * already holds. Nothing is fabricated: a commit the agent cites is a commit
 * that exists, with the SHA to prove it. The agent decides what to fetch; these
 * are the tools it reaches for.
 */

const API = "https://api.github.com";
const API_VERSION = "2022-11-28";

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
    throw new Error(`GitHub API ${response.status}: ${detail.slice(0, 200)}`);
  }
  return response.json() as Promise<T>;
}

export type RepoCommit = {
  sha: string;
  message: string;
  author: string | null;
  date: string | null;
};

export type RepoPullRequest = {
  number: number;
  title: string;
  state: string;
  merged: boolean;
  author: string | null;
  headRef: string;
  baseRef: string;
  createdAt: string;
  url: string;
};

/** Recent commits on a branch, newest first. */
export async function listRecentCommits(input: {
  token: string;
  fullName: string;
  branch?: string;
  limit?: number;
}): Promise<RepoCommit[]> {
  const limit = Math.min(input.limit ?? 20, 50);
  const q = input.branch ? `sha=${encodeURIComponent(input.branch)}&` : "";
  const commits = await gh<
    Array<{
      sha: string;
      commit: { message: string; author: { name?: string; date?: string } | null };
      author: { login?: string } | null;
    }>
  >(`${API}/repos/${input.fullName}/commits?${q}per_page=${limit}`, input.token);

  return commits.map((commit) => ({
    sha: commit.sha.slice(0, 7),
    // First line only — commit bodies bloat the context window fast.
    message: commit.commit.message.split("\n")[0].slice(0, 200),
    author: commit.author?.login || commit.commit.author?.name || null,
    date: commit.commit.author?.date || null,
  }));
}

/** Pull requests, newest first, across states. */
export async function listPullRequests(input: {
  token: string;
  fullName: string;
  limit?: number;
}): Promise<RepoPullRequest[]> {
  const limit = Math.min(input.limit ?? 20, 50);
  const prs = await gh<
    Array<{
      number: number;
      title: string;
      state: string;
      merged_at: string | null;
      user: { login?: string } | null;
      head: { ref: string };
      base: { ref: string };
      created_at: string;
      html_url: string;
    }>
  >(`${API}/repos/${input.fullName}/pulls?state=all&sort=created&direction=desc&per_page=${limit}`, input.token);

  return prs.map((pr) => ({
    number: pr.number,
    title: pr.title,
    state: pr.state,
    merged: Boolean(pr.merged_at),
    author: pr.user?.login ?? null,
    headRef: pr.head.ref,
    baseRef: pr.base.ref,
    createdAt: pr.created_at,
    url: pr.html_url,
  }));
}
