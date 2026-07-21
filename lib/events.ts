export type AgentName = "Release Commander" | "Production Investigator" | "TimeShift" | "ProofPatch" | "Verifier" | "Engineering Memory" | "PR Reviewer";
export type EventKind =
  | "deploy.status"
  | "flight.event"
  | "metrics.tick"
  | "incident.detected"
  | "atlas.voice"
  | "agent.started"
  | "agent.step"
  | "timeline.updated"
  | "memory.recalled"
  | "counterfactual.result"
  | "runtime.status"
  | "codex.progress"
  | "codex.file_change"
  | "patch.candidate"
  | "patch.ready"
  | "verify.output"
  | "verify.result"
  | "scenario.recovered"
  | "postmortem.ready"
  | "analysis.progress"
  | "analysis.ready"
  | "infra.progress"
  | "infra.ready"
  | "patch.pr"
  // Release Commander → proof-gated PR pipeline. Every payload carries a
  // `findingId` so a batch run over many findings on one runId stays legible.
  | "prove.finding.started"
  | "prove.stage"
  | "prove.proof.line"
  | "prove.review"
  | "prove.finding.result"
  | "prove.batch.progress";

export type AtlasEvent = {
  id: string;
  seq: number;
  type: EventKind;
  ts: number;
  payload: Record<string, unknown>;
};

export type AtlasVoice = {
  message: string;
  tone: "calm" | "pain" | "thinking" | "request" | "recovered";
};

export type RuntimeStatus = {
  requestedMode: "replay" | "live" | "hybrid" | "record";
  activeMode: "replay" | "live";
  provider: "fixture" | "gpt-5.6" | "codex" | "gemini-3.1-pro-preview";
  message: string;
};

export type FlightEvent = {
  title: string;
  detail: string;
  tag: "DEPLOY" | "MIGRATION" | "FEATURE FLAG" | "ANOMALY" | "RECOVERY";
  tone: "cyan" | "amber" | "red" | "green";
};

export const initialFlight: FlightEvent[] = [
  { title: "Release v2.8.0 is ready", detail: "checkout-service · 3 commits awaiting approval", tag: "DEPLOY", tone: "cyan" },
];

export const timelineNodes = [
  "Release v2.8.0", "cache migration", "cache_v2 flag", "cold cache stampede", "p95 latency", "checkout failures"
];
