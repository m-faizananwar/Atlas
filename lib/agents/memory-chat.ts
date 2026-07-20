import "server-only";

import { Agent, run, setTracingDisabled, tool } from "@openai/agents";
import { z } from "zod";
import {
  createInstallationToken,
  revokeInstallationToken,
  getRepositoryFile,
  listRepositoryTree,
} from "@/lib/github/app";
import { listRecentCommits, listPullRequests } from "@/lib/github/repo-context";
import { readWorkspaceActivity } from "@/lib/workspace-records";

setTracingDisabled(process.env.OPENAI_AGENTS_ENABLE_TRACING !== "1");

/**
 * Engineering Memory as something you talk to.
 *
 * Storing incidents was never the point on its own — a list you scroll is a
 * log, not a memory. This is the agent that gives the pillar a use: ask it a
 * question about the repository's history and it answers from real evidence,
 * deciding for itself which sources to read.
 *
 * It is grounded, not generative. Every tool returns real data — commits, pull
 * requests, files, and the incidents and verified repairs the workspace has
 * recorded. The system prompt forbids inventing anything the tools did not
 * return, and asks for a SHA, PR number, or incident title behind each claim,
 * so an answer can be checked against the repository rather than trusted.
 *
 * The agent chooses its own tool calls — that is the agentic part. A question
 * about "what changed recently" pulls commits; "how did we fix the cache bug"
 * pulls incidents and the PR that closed it; "what does this function do" reads
 * the file. Nothing is pre-fetched and stuffed into the prompt.
 */

export type MemoryChatResult = {
  answer: string;
  citations: string[];
};

export async function chatWithMemory(input: {
  workspaceId: string;
  provider: "local" | "supabase";
  installationId: string;
  fullName: string;
  defaultBranch: string;
  question: string;
}): Promise<MemoryChatResult> {
  let token: string | null = null;
  const citations = new Set<string>();

  try {
    token = await createInstallationToken(input.installationId);
    const activeToken = token;

    const recallMemories = tool({
      name: "recall_incidents_and_repairs",
      description:
        "Recall the incidents and verified repairs Atlas has recorded for this workspace. Use for questions about what has broken, what was fixed, and how.",
      parameters: z.object({}),
      execute: async () => {
        const activity = await readWorkspaceActivity(input.provider, input.workspaceId);
        if (activity.incidents.length === 0 && activity.memories.length === 0) {
          return "No incidents or repairs have been recorded for this workspace yet.";
        }
        activity.incidents.forEach((incident) => citations.add(incident.title));
        return JSON.stringify({
          incidents: activity.incidents.map((incident) => ({
            title: incident.title,
            status: incident.status,
            severity: incident.severity,
            cause: incident.rootCause,
          })),
          repairs: activity.memories.map((memory) => ({
            title: memory.title,
            summary: memory.summary,
            confidence: memory.confidence,
          })),
        });
      },
    });

    const commits = tool({
      name: "list_recent_commits",
      description:
        "List recent commits on a branch (default: the repository default branch), newest first. Use for 'what changed', history, and authorship questions.",
      parameters: z.object({
        branch: z.string().nullable(),
        limit: z.number().nullable(),
      }),
      execute: async ({ branch, limit }) => {
        const rows = await listRecentCommits({
          token: activeToken,
          fullName: input.fullName,
          branch: branch || input.defaultBranch,
          limit: limit ?? 20,
        });
        rows.forEach((commit) => citations.add(`commit ${commit.sha}`));
        return JSON.stringify(rows);
      },
    });

    const pulls = tool({
      name: "list_pull_requests",
      description:
        "List pull requests across all states, newest first, with merged status. Use for questions about changes, reviews, and what shipped.",
      parameters: z.object({ limit: z.number().nullable() }),
      execute: async ({ limit }) => {
        const rows = await listPullRequests({
          token: activeToken,
          fullName: input.fullName,
          limit: limit ?? 20,
        });
        rows.forEach((pr) => citations.add(`PR #${pr.number}`));
        return JSON.stringify(rows);
      },
    });

    const tree = tool({
      name: "list_files",
      description: "List the repository's file tree so you know which paths exist before reading one.",
      parameters: z.object({}),
      execute: async () => {
        const paths = await listRepositoryTree(activeToken, input.fullName, input.defaultBranch);
        return JSON.stringify(paths.slice(0, 400));
      },
    });

    const readFile = tool({
      name: "read_file",
      description: "Read one file from the repository by path. Use to answer questions about what specific code does.",
      parameters: z.object({ path: z.string() }),
      execute: async ({ path }) => {
        const content = await getRepositoryFile(activeToken, input.fullName, path);
        if (content == null) return `File not found: ${path}`;
        citations.add(path);
        return content.slice(0, 8000);
      },
    });

    const agent = new Agent({
      name: "Engineering Memory",
      model: process.env.OPENAI_MODEL_REASONING || "gpt-5.6",
      instructions: [
        `You are Atlas's Engineering Memory for the repository ${input.fullName}.`,
        "You answer questions about this repository's history and code, grounded strictly in what your tools return.",
        "",
        "Rules:",
        "- Only state things a tool actually returned. Never invent a commit, PR, file, incident, or fix.",
        "- Behind every factual claim, cite the evidence: a commit SHA, a PR number, an incident title, or a file path.",
        "- If the tools do not contain the answer, say so plainly rather than guessing.",
        "- Prefer specific, short answers. The engineer is scanning, not reading an essay.",
        "- When asked how something was fixed, connect the incident to the repair and the PR that closed it if the evidence supports it.",
      ].join("\n"),
      tools: [recallMemories, commits, pulls, tree, readFile],
    });

    const result = await run(agent, input.question);

    return {
      answer: result.finalOutput ?? "I could not produce an answer.",
      citations: [...citations],
    };
  } finally {
    if (token) await revokeInstallationToken(token).catch(() => {});
  }
}
