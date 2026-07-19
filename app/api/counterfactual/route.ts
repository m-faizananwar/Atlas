import { runCounterfactual } from "@/lib/scenario";
import { hasEvent } from "@/lib/bus";
import { runIdFromRequest } from "@/lib/run";
export async function POST(request: Request) {
  const runId = runIdFromRequest(request);
  if (!hasEvent(runId, "timeline.updated")) return Response.json({ ok: false, error: "An evidence-linked investigation is required before TimeShift." }, { status: 409 });
  if (hasEvent(runId, "counterfactual.result")) return Response.json({ ok: false, error: "This run already has a TimeShift branch." }, { status: 409 });
  void runCounterfactual(runId);
  return Response.json({ ok: true, counterfactualId: "timeshift-0719", runId });
}
