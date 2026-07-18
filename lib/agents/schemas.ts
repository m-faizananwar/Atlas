import { z } from "zod";

export const EvidenceRef = z.object({
  id: z.string(),
  source: z.enum(["commit", "log", "metric_window", "flag_event", "deploy_event"]),
  classification: z.enum(["observed", "inferred", "uncertain"]),
  label: z.string(),
  locator: z.string(),
});
export const RootCause = z.object({ statement: z.string(), confidence: z.number().min(0).max(100), evidenceRefs: z.array(EvidenceRef).min(1) });
export const PatchSummary = z.object({ filesChanged: z.array(z.string()), testNames: z.array(z.string()), summary: z.string(), blastRadius: z.string(), diff: z.string() });
export const TimelineStep = z.object({
  label: z.string(),
  finding: z.string(),
  classification: z.enum(["observed", "inferred", "uncertain"]),
  evidenceRefs: z.array(EvidenceRef).min(1),
});
export const InvestigationResult = z.object({
  title: z.string(),
  rootCause: RootCause,
  timeline: z.array(TimelineStep).min(3).max(8),
});
export type EvidenceRef = z.infer<typeof EvidenceRef>;
export type PatchSummary = z.infer<typeof PatchSummary>;
export type InvestigationResult = z.infer<typeof InvestigationResult>;
