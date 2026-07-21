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

export type WorkflowRun = {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
  branch: string;
  commitSha: string;
  event: string;
  createdAt: string;
  url: string;
};

/**
 * CI runs from GitHub Actions — the build/test signal, ingested the same way
 * as deployments and PRs. Real data: each run is an actual workflow execution
 * with its status, conclusion, the commit it ran on, and a link to the logs.
 */
export async function listWorkflowRuns(input: {
  token: string;
  fullName: string;
  limit?: number;
}): Promise<WorkflowRun[]> {
  const limit = Math.min(input.limit ?? 20, 50);
  const data = await gh<{
    workflow_runs: Array<{
      id: number;
      name: string | null;
      status: string;
      conclusion: string | null;
      head_branch: string | null;
      head_sha: string;
      event: string;
      created_at: string;
      html_url: string;
    }>;
  }>(`${API}/repos/${input.fullName}/actions/runs?per_page=${limit}`, input.token);

  return (data.workflow_runs || []).map((run) => ({
    id: run.id,
    name: run.name || "workflow",
    status: run.status,
    conclusion: run.conclusion,
    branch: run.head_branch || "",
    commitSha: run.head_sha.slice(0, 7),
    event: run.event,
    createdAt: run.created_at,
    url: run.html_url,
  }));
}

export type RepoBranch = { name: string; commitSha: string };

/** Branch names, so history can be gathered across all of them, not just one. */
export async function listBranches(input: {
  token: string;
  fullName: string;
  limit?: number;
}): Promise<RepoBranch[]> {
  const limit = Math.min(input.limit ?? 30, 100);
  const branches = await gh<Array<{ name: string; commit: { sha: string } }>>(
    `${API}/repos/${input.fullName}/branches?per_page=${limit}`,
    input.token,
  );
  return branches.map((b) => ({ name: b.name, commitSha: b.commit.sha.slice(0, 7) }));
}

/**
 * Recent commits across every branch, newest first, de-duplicated by SHA.
 *
 * A commit that only ever lived on a feature branch — the one a failed
 * deployment was cut from, say — is invisible to a default-branch-only read.
 * This walks the branches (bounded) so that history is actually complete, and
 * tags each commit with the branches it was found on.
 */
export async function listCommitsAcrossBranches(input: {
  token: string;
  fullName: string;
  branchLimit?: number;
  perBranch?: number;
}): Promise<Array<RepoCommit & { branches: string[] }>> {
  const branches = await listBranches({
    token: input.token,
    fullName: input.fullName,
    limit: input.branchLimit ?? 12,
  });

  const bySha = new Map<string, RepoCommit & { branches: string[] }>();
  await Promise.all(
    branches.map(async (branch) => {
      try {
        const commits = await listRecentCommits({
          token: input.token,
          fullName: input.fullName,
          branch: branch.name,
          limit: input.perBranch ?? 15,
        });
        for (const commit of commits) {
          const existing = bySha.get(commit.sha);
          if (existing) {
            if (!existing.branches.includes(branch.name)) existing.branches.push(branch.name);
          } else {
            bySha.set(commit.sha, { ...commit, branches: [branch.name] });
          }
        }
      } catch {
        // One unreadable branch must not drop the rest.
      }
    }),
  );

  return [...bySha.values()].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
}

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
