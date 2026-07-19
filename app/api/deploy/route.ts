import { runDeployment } from "@/lib/scenario";
import { hasEvent } from "@/lib/bus";
import { missingRunIdResponse, runIdFromRequest } from "@/lib/run";
import { rejectCrossOriginMutation } from "@/lib/http-security";
export async function POST(request: Request) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) return rejected;
  const runId = runIdFromRequest(request);
  if (!runId) return missingRunIdResponse();
  if (hasEvent(runId, "deploy.status")) return Response.json({ ok: false, error: "This run already started. Reset the demo to deploy again." }, { status: 409 });
  void runDeployment(runId);
  return Response.json({ ok: true, deployId: "dep-0719", runId });
}
