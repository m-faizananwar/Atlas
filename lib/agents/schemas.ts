import { z } from "zod";

export const EvidenceRef = z.object({
  id: z.string(), source: z.enum(["commit", "log", "metric_window", "flag_event", "deploy_event"]), label: z.string(), locator: z.string(),
});
export const RootCause = z.object({ statement: z.string(), confidence: z.number().min(0).max(100), evidenceRefs: z.array(EvidenceRef) });
export const PatchSummary = z.object({ filesChanged: z.array(z.string()), testNames: z.array(z.string()), summary: z.string(), blastRadius: z.string(), diff: z.string() });
export type EvidenceRef = z.infer<typeof EvidenceRef>;
export type PatchSummary = z.infer<typeof PatchSummary>;
