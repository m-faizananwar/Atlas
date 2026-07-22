import "server-only";

import { Agent, run, setTracingDisabled, tool } from "@openai/agents";
import { z } from "zod";
import {
  createInstallationTokenForRepo,
  revokeInstallationToken,
  getRepositoryFile,
  listRepositoryTree,
} from "@/lib/github/app";
import {
  listRecentCommits,
  listPullRequests,
  listCommitsAcrossBranches,
} from "@/lib/github/repo-context";
import { readWorkspaceActivity } from "@/lib/workspace-records";
import { listWorkspaceNotes } from "@/lib/workspace-notes";
import { buildIndex, search, type Embedded } from "@/lib/agents/embeddings";
import { withReasoningFallback } from "@/lib/agents/model-provider";

setTracingDisabled(process.env.OPENAI_AGENTS_ENABLE_TRACING !== "1");

/** Split long text on paragraph boundaries so each chunk embeds meaningfully. */
function chunk(text: string, size: number): string[] {
  if (text.length <= size) return [text];
  const out: string[] = [];
  let buf = "";
  for (const para of text.split(/\n{2,}/)) {
    if (buf && buf.length + para.length > size) {
      out.push(buf.trim());
      buf = "";
    }
    buf += (buf ? "\n\n" : "") + para;
  }
  if (buf.trim()) out.push(buf.trim());
  return out.length ? out : [text.slice(0, size)];
}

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
    token = await createInstallationTokenForRepo(input.installationId, input.fullName);
    // Re-mintable token. A long agent run can outlive an installation token,
    // and an app restart (a deploy) mid-request can invalidate it — either
    // surfaces as a GitHub 401 "Bad credentials". On a 401 we mint a fresh
    // token once and retry, so a transient credential blip self-heals instead
    // of reaching the user as a dead end.
    let activeToken = token;
    const is401 = (error: unknown) =>
      error instanceof Error && (error.message.includes("401") || /bad credentials/i.test(error.message));
    const ghCall = async <T>(fn: (t: string) => Promise<T>): Promise<T> => {
      try {
        return await fn(activeToken);
      } catch (error) {
        if (!is401(error)) throw error;
        activeToken = token = await createInstallationTokenForRepo(input.installationId, input.fullName);
        return await fn(activeToken);
      }
    };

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
        const count = limit ?? 20;
        const fetchCommits = (ref?: string) =>
          ghCall((t) => listRecentCommits({ token: t, fullName: input.fullName, branch: ref, limit: count }));
        const requested = branch || input.defaultBranch;
        try {
          let rows = await fetchCommits(requested);
          // A stale or wrong stored default branch makes `?sha=<branch>` return
          // nothing (or 404). Fall back to the repository's real default branch
          // — GitHub picks it when no sha is given — so authorship questions
          // still resolve instead of failing.
          if (rows.length === 0 && requested) rows = await fetchCommits(undefined);
          rows.forEach((commit) => citations.add(`commit ${commit.sha}`));
          return JSON.stringify(rows);
        } catch {
          try {
            const rows = await fetchCommits(undefined);
            rows.forEach((commit) => citations.add(`commit ${commit.sha}`));
            return JSON.stringify(rows);
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            // Give the model the real error and clear instructions, so it does
            // not paraphrase a 404 as an "authentication error".
            return `Could not list commits for ${input.fullName} (${message}). Answer from pull requests and search_engineering_context, and note that commit-level authorship was unavailable — do not call it an authentication problem unless the error text says so.`;
          }
        }
      },
    });

    const pulls = tool({
      name: "list_pull_requests",
      description:
        "List pull requests across all states, newest first, with merged status. Use for questions about changes, reviews, and what shipped.",
      parameters: z.object({ limit: z.number().nullable() }),
      execute: async ({ limit }) => {
        const rows = await ghCall((t) =>
          listPullRequests({ token: t, fullName: input.fullName, limit: limit ?? 20 }),
        );
        rows.forEach((pr) => citations.add(`PR #${pr.number}`));
        return JSON.stringify(rows);
      },
    });

    const tree = tool({
      name: "list_files",
      description: "List the repository's file tree so you know which paths exist before reading one.",
      parameters: z.object({}),
      execute: async () => {
        let paths = await listRepositoryTree(activeToken, input.fullName, input.defaultBranch);
        // listRepositoryTree swallows errors and returns [], so a transient 401
        // looks identical to an empty repository. Re-mint once and retry so a
        // credential blip is not reported to the user as "no files".
        if (paths.length === 0) {
          activeToken = token = await createInstallationTokenForRepo(input.installationId, input.fullName);
          paths = await listRepositoryTree(activeToken, input.fullName, input.defaultBranch);
        }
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

    // Embedding index over the whole engineering corpus — commits across ALL
    // branches, pull requests in ALL states (including closed/dropped ones),
    // and the workspace's incidents and repairs. Built once on first search and
    // reused, so repeated searches in one conversation do not re-embed. This is
    // the semantic layer: the model asks in natural language and gets the
    // closest passages, not an exact-string match and not the whole corpus.
    type Doc = { kind: string; ref: string; text: string };
    let indexPromise: Promise<Embedded<Doc>[]> | null = null;
    const buildCorpus = async (): Promise<Embedded<Doc>[]> => {
      const [commits, pulls, activity, notes] = await Promise.all([
        ghCall((t) => listCommitsAcrossBranches({ token: t, fullName: input.fullName })),
        ghCall((t) => listPullRequests({ token: t, fullName: input.fullName, limit: 40 })),
        readWorkspaceActivity(input.provider, input.workspaceId),
        listWorkspaceNotes(input.provider, input.workspaceId),
      ]);
      const docs: Doc[] = [
        // Uploaded team chats/discussions are chunked so a long thread does not
        // become one giant low-signal vector; each chunk is retrievable on its
        // own and cites its note title.
        ...notes.flatMap((note) =>
          chunk(note.content, 1200).map((part, i) => ({
            kind: "note" as const,
            ref: `note: ${note.title}`,
            text: `Team note (${note.source}) "${note.title}"${i > 0 ? ` [part ${i + 1}]` : ""}: ${part}`,
          })),
        ),
        ...commits.map((c) => ({
          kind: "commit",
          ref: `commit ${c.sha}`,
          text: `Commit ${c.sha} on ${c.branches.join(", ")} by ${c.author ?? "unknown"}: ${c.message}`,
        })),
        ...pulls.map((p) => ({
          kind: "pull",
          ref: `PR #${p.number}`,
          text: `Pull request #${p.number} [${p.merged ? "merged" : p.state}] ${p.headRef}→${p.baseRef} by ${p.author ?? "unknown"}: ${p.title}`,
        })),
        ...activity.incidents.map((inc) => ({
          kind: "incident",
          ref: inc.title,
          text: `Incident (${inc.severity}, ${inc.status}): ${inc.title}. Cause: ${inc.rootCause}`,
        })),
        ...activity.memories.map((m) => ({
          kind: "repair",
          ref: m.title,
          text: `Verified repair: ${m.title}. ${m.summary}`,
        })),
      ];
      return buildIndex(docs, (d) => d.text);
    };

    const semanticSearch = tool({
      name: "search_engineering_context",
      description:
        "Semantically search the repository's whole engineering history — commits across all branches, pull requests in every state including closed and dropped ones, recorded incidents and repairs, and any team chats/notes the workspace has uploaded (the discussions and decisions behind the code). Use this first for any 'why', 'how', 'when did we', 'what did the team decide', or 'have we' question; it finds relevant context even when the wording does not match.",
      parameters: z.object({ query: z.string(), limit: z.number().nullable() }),
      execute: async ({ query, limit }) => {
        if (!indexPromise) indexPromise = buildCorpus();
        const index = await indexPromise;
        if (index.length === 0) return "The repository has no indexed history yet.";
        const hits = await search(index, query, Math.min(limit ?? 12, 20));
        hits.forEach((h) => citations.add(h.item.ref));
        return JSON.stringify(
          hits.map((h) => ({ relevance: Number(h.score.toFixed(3)), ...h.item })),
        );
      },
    });

    return withReasoningFallback(async ({ model }) => {
      const agent = new Agent({
        name: "Engineering Memory",
        model,
        instructions: [
          `You are Atlas's Engineering Memory for the repository ${input.fullName}.`,
          "You answer questions about this repository's history and code, grounded strictly in what your tools return.",
          "",
          "Approach:",
          "- For any question about why/how/when something happened, call search_engineering_context first — it searches all branches and all pull-request states semantically and is the fastest way to the relevant history.",
          "- Use list_recent_commits, list_pull_requests, list_files, and read_file to confirm or expand on a specific detail the search surfaced.",
          "",
          "Rules:",
          "- Only state things a tool actually returned. Never invent a commit, PR, file, incident, or fix.",
          "- Behind every factual claim, cite the evidence: a commit SHA, a PR number, an incident title, or a file path.",
          "- If the tools do not contain the answer, say so plainly rather than guessing.",
          "- Prefer specific, short answers. The engineer is scanning, not reading an essay.",
          "- When asked how something was fixed, connect the incident to the repair and the PR that closed it if the evidence supports it.",
        ].join("\n"),
        tools: [semanticSearch, recallMemories, commits, pulls, tree, readFile],
      });

      const result = await run(agent, input.question);

      return {
        answer: result.finalOutput ?? "I could not produce an answer.",
        citations: [...citations],
      };
    });
  } finally {
    if (token) await revokeInstallationToken(token).catch(() => {});
  }
}
