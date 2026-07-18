import { runPatch } from "@/lib/scenario";
import { runIdFromRequest } from "@/lib/run";
export async function POST(request: Request) { const runId = runIdFromRequest(request); void runPatch(runId); return Response.json({ ok: true, patchId: "patch-0719", runId }); }
