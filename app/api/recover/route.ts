import { runRecovery } from "@/lib/scenario";
import { runIdFromRequest } from "@/lib/run";
export async function POST(request: Request) { const runId = runIdFromRequest(request); void runRecovery(runId); return Response.json({ ok: true, runId }); }
