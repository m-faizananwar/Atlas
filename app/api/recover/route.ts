import { runRecovery } from "@/lib/scenario";
import { canRecover } from "@/lib/bus";
import { runIdFromRequest } from "@/lib/run";
export async function POST(request: Request) {
  const runId = runIdFromRequest(request);
  const approval = await request.json().catch(() => null) as { plan?: string; apply?: boolean } | null;
  if (approval?.plan !== "patched_redeploy" || approval.apply !== true) {
    return Response.json({ ok: false, error: "Explicit patched-redeploy approval is required." }, { status: 400 });
  }
  const gate = canRecover(runId);
  if (!gate.allowed) {
    return Response.json({ ok: false, error: gate.recovered ? "This run has already recovered." : "A passing red/green proof is required before recovery." }, { status: 409 });
  }
  void runRecovery(runId);
  return Response.json({ ok: true, runId });
}
