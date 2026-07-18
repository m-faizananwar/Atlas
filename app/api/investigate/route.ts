import { runInvestigation } from "@/lib/scenario";
import { runIdFromRequest } from "@/lib/run";
export async function POST(request: Request) { const runId = runIdFromRequest(request); void runInvestigation(runId); return Response.json({ ok: true, investigationId: "investigation-0719", runId }); }
