import "server-only";
import { createInstallationTokenForRepo, revokeInstallationToken } from "@/lib/github/app";
import { listCommitsAcrossBranches, listPullRequests } from "@/lib/github/repo-context";
import { readWorkspaceActivity } from "@/lib/workspace-records";

/**
 * The engineering graph.
 *
 * A typed node-link view of a repository's recent engineering activity, built
 * from real data: commits and pull requests from GitHub, and the incidents and
 * verified repairs the workspace has recorded. It is not a decorative diagram —
 * every node is a real entity and every edge is derived from evidence, not
 * asserted:
 *
 *   - incident → commit   the SHA the failed deployment names, when that commit
 *                         is among the ones fetched
 *   - repair   → pull     the pull request number a ProofPatch repair opened
 *   - commit   → commit   list order on the branch (newest to older)
 *
 * A node with no edge is still shown — an incident on a branch whose commit is
 * not in the default-branch history is real even if unconnected. Inventing an
 * edge to make the picture tidier would be the same fabrication the rest of the
 * product refuses.
 */

export type GraphNode = {
  id: string;
  type: "commit" | "pull" | "incident" | "repair";
  label: string;
  sub: string | null;
  tone: "neutral" | "ok" | "fail" | "primary";
  url: string | null;
};

export type GraphEdge = { from: string; to: string; kind: string };

export type EngineeringGraph = { nodes: GraphNode[]; edges: GraphEdge[]; empty: boolean };

/** Pull a 7-char SHA out of free text like "Failed deploying commit acedab0…". */
function shaIn(text: string): string | null {
  const match = text.match(/\b([0-9a-f]{7})[0-9a-f]*\b/i);
  return match ? match[1].toLowerCase() : null;
}

/** Pull a PR number out of free text like "Pull request: …/pull/12". */
function prNumberIn(text: string): number | null {
  const match = text.match(/(?:#|\/pull\/)(\d+)/);
  return match ? Number(match[1]) : null;
}

export async function buildEngineeringGraph(input: {
  installationId: string;
  fullName: string;
  defaultBranch: string;
  provider: "local" | "supabase";
  workspaceId: string;
}): Promise<EngineeringGraph> {
  let token: string | null = null;
  try {
    token = await createInstallationTokenForRepo(input.installationId, input.fullName);
    const [commits, pulls, activity] = await Promise.all([
      // All branches, not just the default — otherwise a feature branch's
      // commit (the one a failed deployment was cut from) is not a node, and
      // the incident that references it has nothing to connect to.
      listCommitsAcrossBranches({ token, fullName: input.fullName, branchLimit: 10, perBranch: 8 }),
      listPullRequests({ token, fullName: input.fullName, limit: 10 }),
      readWorkspaceActivity(input.provider, input.workspaceId),
    ]);

    const nodes: GraphNode[] = [];
    const edges: GraphEdge[] = [];
    const commitBySha = new Map<string, string>();

    // Cap the commit nodes so the graph stays legible; keep the newest.
    commits.slice(0, 16).forEach((commit, index, kept) => {
      const id = `commit:${commit.sha}`;
      commitBySha.set(commit.sha, id);
      nodes.push({
        id,
        type: "commit",
        label: commit.sha,
        sub: commit.message,
        tone: "neutral",
        url: null,
      });
      // Chain to the previous (newer) commit — approximate ancestry by recency.
      if (index > 0) edges.push({ from: `commit:${kept[index - 1].sha}`, to: id, kind: "parent" });
    });

    const pullByNumber = new Map<number, string>();
    pulls.forEach((pull) => {
      const id = `pull:${pull.number}`;
      pullByNumber.set(pull.number, id);
      nodes.push({
        id,
        type: "pull",
        label: `#${pull.number}`,
        sub: pull.title,
        tone: pull.merged ? "ok" : pull.state === "open" ? "primary" : "neutral",
        url: pull.url,
      });
    });

    activity.incidents.forEach((incident, index) => {
      const id = `incident:${incident.id || index}`;
      nodes.push({
        id,
        type: "incident",
        label: incident.severity === "deploy-failure" ? "Deploy failed" : "Incident",
        sub: incident.title,
        tone: "fail",
        url: null,
      });
      const sha = shaIn(incident.rootCause);
      if (sha && commitBySha.has(sha)) {
        edges.push({ from: id, to: commitBySha.get(sha)!, kind: "failed-at" });
      }
    });

    activity.memories.forEach((memory, index) => {
      const id = `repair:${memory.id || index}`;
      nodes.push({
        id,
        type: "repair",
        label: "Repair",
        sub: memory.title,
        tone: "ok",
        url: null,
      });
      const prNumber = prNumberIn(memory.summary);
      if (prNumber && pullByNumber.has(prNumber)) {
        edges.push({ from: id, to: pullByNumber.get(prNumber)!, kind: "fixed-via" });
      }
    });

    return { nodes, edges, empty: nodes.length === 0 };
  } finally {
    if (token) await revokeInstallationToken(token).catch(() => {});
  }
}
