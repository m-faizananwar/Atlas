import { requireWorkspaceData } from "@/lib/workspace";
import { rejectCrossOriginMutation } from "@/lib/http-security";
import { addWorkspaceNote, listWorkspaceNotes } from "@/lib/workspace-notes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_CONTENT = 200_000; // ~200 KB of pasted chat is plenty; bounds the embed cost.

/** List the workspace's uploaded engineering notes. */
export async function GET() {
  let workspace;
  try {
    workspace = await requireWorkspaceData("/app/memory");
  } catch {
    return Response.json({ ok: false, error: "Sign in required." }, { status: 401 });
  }
  const notes = await listWorkspaceNotes(workspace.provider, workspace.workspace.id);
  // Do not ship full bodies back to the list view — a preview is enough.
  return Response.json({
    ok: true,
    notes: notes.map((note) => ({
      id: note.id,
      title: note.title,
      source: note.source,
      createdAt: note.createdAt,
      preview: note.content.slice(0, 160),
      length: note.content.length,
    })),
  });
}

/** Upload a team chat / note into Engineering Memory. */
export async function POST(request: Request) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) return rejected;

  let workspace;
  try {
    workspace = await requireWorkspaceData("/app/memory");
  } catch {
    return Response.json({ ok: false, error: "Sign in required." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    title?: string;
    source?: string;
    content?: string;
  } | null;

  const content = body?.content?.trim();
  if (!content) {
    return Response.json({ ok: false, error: "Paste some chat or notes first." }, { status: 400 });
  }
  if (content.length > MAX_CONTENT) {
    return Response.json(
      { ok: false, error: "That's too long — split it into smaller uploads." },
      { status: 400 },
    );
  }

  const stored = await addWorkspaceNote({
    provider: workspace.provider,
    workspaceId: workspace.workspace.id,
    title: (body?.title || "").slice(0, 200),
    source: (body?.source || "chat").slice(0, 40),
    content,
  });

  if (!stored) {
    return Response.json({ ok: false, error: "Could not save the note." }, { status: 500 });
  }
  return Response.json({ ok: true });
}
