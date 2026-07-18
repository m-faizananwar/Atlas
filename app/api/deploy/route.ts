import { runDeployment } from "@/lib/scenario";
import { runIdFromRequest } from "@/lib/run";
export async function POST(request: Request) { const runId = runIdFromRequest(request); void runDeployment(runId); return Response.json({ ok: true, deployId: "dep-0719", runId }); }
