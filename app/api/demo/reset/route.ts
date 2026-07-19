import { resetBus } from "@/lib/bus";
import { missingRunIdResponse, runIdFromRequest } from "@/lib/run";
import { rejectCrossOriginMutation } from "@/lib/http-security";

export async function POST(request: Request) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) return rejected;
  const runId = runIdFromRequest(request);
  if (!runId) return missingRunIdResponse();
  resetBus(runId);
  return Response.json({ ok: true, runId });
}
