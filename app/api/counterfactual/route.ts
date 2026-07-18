import { runCounterfactual } from "@/lib/scenario";
import { runIdFromRequest } from "@/lib/run";
export async function POST(request: Request) { const runId = runIdFromRequest(request); void runCounterfactual(runId); return Response.json({ ok: true, counterfactualId: "timeshift-0719", runId }); }
