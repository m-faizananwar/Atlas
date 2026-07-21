import { requireWorkspaceData } from "@/lib/workspace";
import { rejectCrossOriginMutation } from "@/lib/http-security";
import { addWorkspaceNote, listWorkspaceNotes } from "@/lib/workspace-notes";
import { extractZipText } from "@/lib/zip";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_CONTENT = 200_000; // ~200 KB of pasted chat is plenty; bounds the embed cost.
const MAX_ZIP_BYTES = 150 * 1024 * 1024; // a WhatsApp "export with media" is mostly media; allow it, we keep only the text.
const MAX_ZIP_CONTENT = 800_000; // extracted transcript cap; keeps the embed cost sane.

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

  let title = "";
  let source = "chat";
  let content = "";

  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("multipart/form-data")) {
    // A chat-export archive — e.g. WhatsApp's "Export chat" .zip, which is a
    // `_chat.txt` transcript plus media. Extract the transcript; count, but do
    // not ingest, the media.
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) {
      return Response.json({ ok: false, error: "No file received." }, { status: 400 });
    }
    if (file.size > MAX_ZIP_BYTES) {
      return Response.json({ ok: false, error: "That archive is too large (max 150 MB). Tip: WhatsApp can export the chat without media." }, { status: 400 });
    }
    title = String(form?.get("title") || file.name.replace(/\.zip$/i, "")).slice(0, 200);
    source = String(form?.get("source") || "whatsapp").slice(0, 40);
    let extract;
    try {
      extract = extractZipText(Buffer.from(await file.arrayBuffer()));
    } catch {
      return Response.json({ ok: false, error: "That doesn't look like a valid ZIP archive." }, { status: 400 });
    }
    content = extract.text;
    if (!content) {
      return Response.json(
        { ok: false, error: "No readable chat text was found in the archive - it may contain only media." },
        { status: 400 },
      );
    }
    if (content.length > MAX_ZIP_CONTENT) {
      content = content.slice(0, MAX_ZIP_CONTENT) + "\n\n[Transcript truncated for length.]";
    }
    if (extract.media > 0) {
      content += `\n\n[Archive also included ${extract.media} media file(s) - images/audio/video, not ingested.]`;
    }
  } else {
    const body = (await request.json().catch(() => null)) as {
      title?: string;
      source?: string;
      content?: string;
    } | null;
    content = body?.content?.trim() || "";
    if (!content) {
      return Response.json({ ok: false, error: "Paste some chat or notes first." }, { status: 400 });
    }
    if (content.length > MAX_CONTENT) {
      return Response.json(
        { ok: false, error: "That's too long - split it into smaller uploads." },
        { status: 400 },
      );
    }
    title = (body?.title || "").slice(0, 200);
    source = (body?.source || "chat").slice(0, 40);
  }

  const stored = await addWorkspaceNote({
    provider: workspace.provider,
    workspaceId: workspace.workspace.id,
    title,
    source,
    content,
  });

  if (!stored) {
    return Response.json({ ok: false, error: "Could not save the note." }, { status: 500 });
  }
  return Response.json({ ok: true });
}
