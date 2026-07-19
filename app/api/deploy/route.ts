import { runDeployment } from "@/lib/scenario";
import { hasEvent } from "@/lib/bus";
import { runIdFromRequest } from "@/lib/run";
export async function POST(request: Request) {
  const runId = runIdFromRequest(request);
  if (hasEvent(runId, "deploy.status")) return Response.json({ ok: false, error: "This run already started. Reset the demo to deploy again." }, { status: 409 });
  void runDeployment(runId);
  return Response.json({ ok: true, deployId: "dep-0719", runId });
}
