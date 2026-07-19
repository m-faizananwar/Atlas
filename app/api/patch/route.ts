import { runPatch } from "@/lib/scenario";
import { hasEvent } from "@/lib/bus";
import { missingRunIdResponse, runIdFromRequest } from "@/lib/run";
import { rejectCrossOriginMutation } from "@/lib/http-security";
export async function POST(request: Request) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) return rejected;
  const runId = runIdFromRequest(request);
  if (!runId) return missingRunIdResponse();
  if (!hasEvent(runId, "timeline.updated")) return Response.json({ ok: false, error: "An evidence-linked investigation is required before ProofPatch." }, { status: 409 });
  if (hasEvent(runId, "patch.candidate")) return Response.json({ ok: false, error: "This run already has a patch candidate." }, { status: 409 });
  void runPatch(runId);
  return Response.json({ ok: true, patchId: "patch-0719", runId });
}
