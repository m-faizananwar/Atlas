import type { AtlasEvent } from "@/lib/events";

export type EvidenceRow = {
  evidence_key: string;
  source: string;
  label: string;
  locator: string;
  claim_kind: string | null;
  payload: Record<string, unknown>;
};

type EvidenceValue = {
  id?: unknown;
  source?: unknown;
  label?: unknown;
  locator?: unknown;
  classification?: unknown;
};

const EVIDENCE_SOURCES = new Set([
  "commit",
  "log",
  "metric_window",
  "flag_event",
  "deploy_event",
]);

const CLAIM_KINDS = new Set(["observed", "inferred", "uncertain"]);

function evidenceValues(value: unknown): EvidenceValue[] {
  if (!value || typeof value !== "object") return [];
  const record = value as Record<string, unknown>;
  const direct = Array.isArray(record.evidenceRefs) ? record.evidenceRefs : [];
  const timeline = Array.isArray(record.timeline)
    ? record.timeline.flatMap((item) => evidenceValues(item))
    : [];
  const rootCause = evidenceValues(record.rootCause);
  return [...direct, ...timeline, ...rootCause] as EvidenceValue[];
}

export function evidenceRows(event: AtlasEvent): EvidenceRow[] {
  const unique = new Map<string, EvidenceRow>();
  for (const evidence of evidenceValues(event.payload)) {
    const key = typeof evidence.id === "string" ? evidence.id : "";
    const source = typeof evidence.source === "string" ? evidence.source : "";
    if (!key || !EVIDENCE_SOURCES.has(source)) continue;
    const classification = typeof evidence.classification === "string"
      && CLAIM_KINDS.has(evidence.classification)
      ? evidence.classification
      : null;
    unique.set(key, {
      evidence_key: key,
      source,
      label: typeof evidence.label === "string" ? evidence.label : key,
      locator: typeof evidence.locator === "string" ? evidence.locator : key,
      claim_kind: classification,
      payload: evidence as Record<string, unknown>,
    });
  }
  return [...unique.values()];
}

export function incidentFingerprint(payload: Record<string, unknown>) {
  const rootCause = payload.rootCause as Record<string, unknown> | undefined;
  const refs = Array.isArray(rootCause?.evidenceRefs)
    ? rootCause.evidenceRefs
        .map((value) => value && typeof value === "object" ? value as Record<string, unknown> : null)
        .filter((value): value is Record<string, unknown> => Boolean(value))
        .map((value) => {
          const source = typeof value.source === "string" ? value.source : "evidence";
          const locator = typeof value.locator === "string"
            ? value.locator
            : typeof value.id === "string" ? value.id : "unknown";
          return `${source}:${locator}`;
        })
        .sort()
    : [];
  // The evidence identity is stable across model paraphrases of the same
  // incident. Fingerprinting only the generated sentence made two live runs
  // miss one another even though they cited the exact same commit, flag,
  // metric window, and log. Keep the text fallback for imported memories that
  // predate evidence-linked investigations.
  if (refs.length > 0) {
    return refs
      .join("|")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 96);
  }
  const statement = typeof rootCause?.statement === "string"
    ? rootCause.statement
    : "cache namespace cold-start regression";
  return statement
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 96);
}

export function postmortemMarkdown(input: {
  title: string;
  incidentId: string;
  rootCause?: Record<string, unknown>;
  recoveredAt: string;
}) {
  const statement = typeof input.rootCause?.statement === "string"
    ? input.rootCause.statement
    : "Root cause is recorded in the evidence-linked incident timeline.";
  const confidence = typeof input.rootCause?.confidence === "number"
    ? `${input.rootCause.confidence}%`
    : "not stated";
  return [
    `# ${input.title}`,
    "",
    `Incident: ${input.incidentId}`,
    `Recovered: ${input.recoveredAt}`,
    "",
    "## Root cause",
    statement,
    "",
    `Confidence: ${confidence}`,
    "",
    "## Recovery policy",
    "Atlas required the incident regression to fail before remediation, pass after the candidate, and receive explicit human approval before the patched redeploy.",
  ].join("\n");
}
