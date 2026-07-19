import { runInvestigation } from "@/lib/scenario";
import { hasEvent } from "@/lib/bus";
import { missingRunIdResponse, runIdFromRequest } from "@/lib/run";
import { rejectCrossOriginMutation } from "@/lib/http-security";
export async function POST(request: Request) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) return rejected;
  const runId = runIdFromRequest(request);
  if (!runId) return missingRunIdResponse();
  if (!hasEvent(runId, "incident.detected")) return Response.json({ ok: false, error: "An incident is required before investigation." }, { status: 409 });
  if (hasEvent(runId, "timeline.updated")) return Response.json({ ok: false, error: "This run is already investigated." }, { status: 409 });
  void runInvestigation(runId);
  return Response.json({ ok: true, investigationId: "investigation-0719", runId });
}
