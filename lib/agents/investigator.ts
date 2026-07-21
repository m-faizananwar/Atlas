import { Agent, run, setTracingDisabled, tool } from "@openai/agents";

// The Agents SDK ships traces to OpenAI's tracing endpoint on a background
// exporter. When that endpoint is slow or unreachable each upload burns a
// 300s headers timeout, and the stalls stack until a ~45s investigation takes
// tens of minutes. The traces are an internal debugging aid, not part of the
// product, so the exporter stays off unless explicitly re-enabled.
setTracingDisabled(process.env.OPENAI_AGENTS_ENABLE_TRACING !== "1");
import { z } from "zod";
import { emit } from "@/lib/bus";
import { incidentEvidence } from "@/lib/agents/evidence";
import { InvestigationResult } from "@/lib/agents/schemas";
import { withReasoningFallback } from "@/lib/agents/model-provider";

const noArgs = z.object({});

function evidenceTool(runId: string, calledTools: Set<string>, name: string, description: string, progress: string, value: unknown) {
  return tool({
    name,
    description,
    parameters: noArgs,
    execute: async () => {
      calledTools.add(name);
      emit(runId, "agent.step", { agent: "Production Investigator", text: progress });
      return JSON.stringify(value);
    },
  });
}

export async function investigateWithAgent(runId: string) {
  return withReasoningFallback(async ({ model }) => {
    const calledTools = new Set<string>();
    const investigator = new Agent({
      name: "Production Investigator",
      model,
      instructions: `You investigate one synthetic checkout-service incident. Use every evidence tool before concluding.
Only make claims supported by returned evidence. Every claim must cite EvidenceRef objects whose id exactly matches an evidence id.
Use classification=observed for direct evidence, inferred for causal connections, and uncertain where evidence is incomplete.
Do not invent files, events, metrics, logs, or identifiers. Return the structured investigation only.`,
      tools: [
        evidenceTool(runId, calledTools, "read_commits", "Read commits in the deployed release.", "Reading deployed checkout-service commits", incidentEvidence.commits),
        evidenceTool(runId, calledTools, "read_deploy_events", "Read release and migration chronology.", "Reconstructing deploy and migration chronology", incidentEvidence.deployEvents),
        evidenceTool(runId, calledTools, "read_flag_events", "Read feature flag changes.", "Checking cache_v2 rollout events", incidentEvidence.flagEvents),
        evidenceTool(runId, calledTools, "read_metric_window", "Read the healthy and degraded metric window.", "Comparing healthy and degraded metric windows", incidentEvidence.metrics),
        evidenceTool(runId, calledTools, "read_incident_logs", "Read relevant checkout-service logs.", "Correlating cache misses with database pressure", incidentEvidence.logs),
      ],
      outputType: InvestigationResult,
    });

    const result = await run(
      investigator,
      "Determine the most likely root cause and build a concise causal timeline for incident INC-2026-0719.",
      { maxTurns: 8, signal: AbortSignal.timeout(60_000) },
    );
    if (!result.finalOutput) throw new Error("Investigator returned no structured output");
    if (calledTools.size !== 5) throw new Error("Investigator did not inspect every required evidence source");
    const parsed = InvestigationResult.parse(result.finalOutput);
    const validIds = new Set<string>([
      ...incidentEvidence.commits.map((item) => item.id),
      ...incidentEvidence.deployEvents.map((item) => item.id),
      ...incidentEvidence.flagEvents.map((item) => item.id),
      ...incidentEvidence.metrics.map((item) => item.id),
      ...incidentEvidence.logs.map((item) => item.id),
    ]);
    const refs = [parsed.rootCause.evidenceRefs, ...parsed.timeline.map((step) => step.evidenceRefs)].flat();
    const invalid = refs.filter((ref) => !validIds.has(ref.id));
    if (invalid.length) throw new Error("Investigator returned an unresolved evidence reference");
    return parsed;
  }, () => {
    emit(runId, "agent.step", { agent: "Production Investigator", text: "OpenAI is unavailable; continuing with Gemini 3.1 Pro Preview" });
  });
}
