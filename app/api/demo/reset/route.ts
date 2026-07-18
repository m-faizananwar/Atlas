import { resetBus } from "@/lib/bus";
import { runIdFromRequest } from "@/lib/run";
export async function POST(request: Request) { const runId = runIdFromRequest(request); resetBus(runId); return Response.json({ ok: true, runId }); }
