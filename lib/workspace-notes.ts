import "server-only";
import { randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { readLocalNotes, addLocalNote } from "@/lib/auth/local";

/**
 * Uploaded engineering notes — team chats, discussions, decisions.
 *
 * These are the "why" that commits and pull requests cannot carry. Stored
 * workspace-scoped and fed into the same embedding search the Memory agent runs
 * over commits, PRs, incidents and repairs, so the agent can answer from a
 * discussion, not only from the diff. It is the user's own content and real
 * retrieval — nothing generated.
 */

export type EngineeringNote = {
  id: string;
  title: string;
  source: string;
  content: string;
  createdAt: number;
};

export async function listWorkspaceNotes(
  provider: "local" | "supabase",
  workspaceId: string,
): Promise<EngineeringNote[]> {
  if (provider === "local") return readLocalNotes(workspaceId);

  const admin = createAdminClient();
  if (!admin) return [];
  const { data } = await admin
    .from("engineering_notes")
    .select("id,title,source,content,created_at")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false })
    .limit(100);
  return (data || []).map((note) => ({
    id: String(note.id),
    title: String(note.title),
    source: String(note.source),
    content: String(note.content),
    createdAt: Date.parse(String(note.created_at)),
  }));
}

export async function addWorkspaceNote(input: {
  provider: "local" | "supabase";
  workspaceId: string;
  title: string;
  source: string;
  content: string;
}): Promise<boolean> {
  const title = input.title.trim() || "Team note";
  const source = input.source.trim() || "chat";
  const content = input.content.trim();
  if (!content) return false;

  if (input.provider === "local") {
    return addLocalNote({
      id: randomUUID(),
      workspaceId: input.workspaceId,
      title,
      source,
      content,
      createdAt: Date.now(),
    });
  }

  const admin = createAdminClient();
  if (!admin) return false;
  const { error } = await admin.from("engineering_notes").insert({
    workspace_id: input.workspaceId,
    title,
    source,
    content,
  });
  return !error;
}
