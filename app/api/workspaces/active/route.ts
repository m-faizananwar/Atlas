import { rejectCrossOriginMutation } from "@/lib/http-security";
import { setActiveWorkspace } from "@/lib/workspace";

export async function POST(request: Request) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) return rejected;
  const body = await request.json().catch(() => null) as { workspaceId?: string } | null;
  if (!body?.workspaceId) {
    return Response.json({ ok: false, error: "workspaceId is required." }, { status: 400 });
  }
  const updated = await setActiveWorkspace(body.workspaceId);
  return updated
    ? Response.json({ ok: true })
    : Response.json({ ok: false, error: "Workspace access denied." }, { status: 403 });
}
