import { history, hasEvent, hasPassingProof } from "@/lib/bus";
import { missingRunIdResponse, runIdFromRequest } from "@/lib/run";
import { rejectCrossOriginMutation } from "@/lib/http-security";
import { requireAccountContext } from "@/lib/workspace";
import { recordRunOutcome, type RunOutcome } from "@/lib/workspace-records";

/**
 * Persist a finished control-room run to the caller's active workspace.
 *
 * The browser reports only that a run ended, by run ID. Everything written is
 * read back out of that run's own server-side event log — the request body is
 * not trusted to describe what happened, and there is no field in it that could.
 *
 * That asymmetry is the point. Atlas's central claim is that its records
 * correspond to things it actually observed; an endpoint that accepted an
 * incident body would let a browser author history and quietly turn the
 * incident log into user input.
 */
export async function POST(request: Request) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) return rejected;

  const runId = runIdFromRequest(request);
  if (!runId) return missingRunIdResponse();

  // Fails closed: no session, no write. The workspace comes from the validated
  // session, never from the request.
  const account = await requireAccountContext("/app");
  const workspaceId = account.workspaces[0]?.id;
  if (!workspaceId) {
    return Response.json({ ok: false, error: "No workspace." }, { status: 409 });
  }

  const log = history(runId);
  if (log.length === 0) {
    return Response.json({ ok: false, error: "Unknown run." }, { status: 404 });
  }
  // Only a run that actually reached an incident is worth recording. A run the
  // operator abandoned mid-deploy is not an incident.
  if (!hasEvent(runId, "incident.detected")) {
    return Response.json({ ok: false, error: "Run produced no incident." }, { status: 409 });
  }

  const payloadOf = (type: string) =>
    (log.find((event) => event.type === type)?.payload ?? {}) as Record<string, unknown>;

  const incident = payloadOf("incident.detected");
  const postmortem = payloadOf("postmortem.ready");
  const timeline = payloadOf("timeline.updated");

  const recovered = hasEvent(runId, "scenario.recovered");
  const proven = hasPassingProof(runId);

  const title =
    String(postmortem.title || incident.title || "") || "Supervised incident";

  // Evidence count is the number of distinct evidence refs the investigation
  // actually cited, not a fixed number — a memory claiming more evidence than
  // the run produced would be the same fabrication in a smaller place.
  const evidenceCount = Array.isArray(timeline.evidence)
    ? (timeline.evidence as unknown[]).length
    : log.filter((event) => event.type === "agent.step").length;

  const outcome: RunOutcome = {
    runId,
    title,
    severity: String(incident.severity || "sev-2"),
    status: recovered ? "recovered" : proven ? "proven" : "investigating",
    // The cause is produced by the investigation and lands on timeline.updated
    // as rootCause.statement — postmortem.ready carries only an id and title.
    // Reading the wrong shape here silently recorded every incident as
    // "cause not recorded" while the investigation had in fact found one.
    rootCause:
      String(
        (timeline.rootCause as { statement?: string } | undefined)?.statement ||
          postmortem.rootCause ||
          incident.rootCause ||
          "",
      ) || "Cause not recorded for this run.",
    // A memory is written only for a run that passed the proof gate and
    // recovered. An unproven fix is not a lesson; storing it would let a
    // future run retrieve a pattern that never worked.
    memory:
      recovered && proven
        ? {
            title,
            summary:
              String(postmortem.summary || "") ||
              `${title} — verified red-to-green and recovered under operator approval.`,
            evidenceCount,
            confidence: 80,
          }
        : null,
    startedAt: log[0]?.ts ?? Date.now(),
  };

  const stored = await recordRunOutcome({
    provider: account.provider,
    workspaceId,
    outcome,
  });

  // A workspace that cannot record is degraded, not broken — the run the
  // operator just supervised still happened and still succeeded.
  return Response.json({ ok: stored, recorded: stored });
}
