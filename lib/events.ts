export type AgentName = "Release Commander" | "Production Investigator" | "TimeShift" | "ProofPatch" | "Verifier" | "Engineering Memory";
export type EventKind =
  | "deploy.status"
  | "flight.event"
  | "metrics.tick"
  | "incident.detected"
  | "atlas.voice"
  | "agent.started"
  | "agent.step"
  | "timeline.updated"
  | "counterfactual.result"
  | "codex.progress"
  | "patch.ready"
  | "verify.output"
  | "verify.result"
  | "scenario.recovered"
  | "postmortem.ready";

export type AtlasEvent = {
  id: string;
  type: EventKind;
  ts: number;
  payload: Record<string, unknown>;
};

export type AtlasVoice = {
  message: string;
  tone: "calm" | "pain" | "thinking" | "request" | "recovered";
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
