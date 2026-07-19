import { EventEmitter } from "node:events";
import type { AtlasEvent, EventKind } from "@/lib/events";

type RunState = {
  emitter: EventEmitter;
  sequence: number;
  log: AtlasEvent[];
  touchedAt: number;
};

const atlasRuntime = globalThis as typeof globalThis & {
  __atlasRuns?: Map<string, RunState>;
};

// Next.js may evaluate route modules in separate bundles during development.
// Keep the registry on the long-lived Node runtime so every route sees the same runs.
const runs = atlasRuntime.__atlasRuns ??= new Map<string, RunState>();
const MAX_RUNS = 100;
const RUN_TTL_MS = 2 * 60 * 60 * 1000;

function pruneRuns() {
  const now = Date.now();
  for (const [runId, state] of runs) {
    if (now - state.touchedAt > RUN_TTL_MS) runs.delete(runId);
  }
  if (runs.size < MAX_RUNS) return;
  const oldest = [...runs.entries()].sort((a, b) => a[1].touchedAt - b[1].touchedAt)[0];
  if (oldest) runs.delete(oldest[0]);
}

function stateFor(runId: string) {
  let state = runs.get(runId);
  if (!state) {
    pruneRuns();
    const emitter = new EventEmitter();
    emitter.setMaxListeners(20);
    state = { emitter, sequence: 0, log: [], touchedAt: Date.now() };
    runs.set(runId, state);
  }
  state.touchedAt = Date.now();
  return state;
}

export function emit(runId: string, type: EventKind, payload: Record<string, unknown> = {}) {
  const state = stateFor(runId);
  const seq = ++state.sequence;
  const event: AtlasEvent = { id: `${runId}-${seq}`, seq, type, ts: Date.now(), payload };
  state.log.push(event);
  state.emitter.emit("atlas", event);
  if (process.env.ATLAS_STORAGE === "supabase") {
    void import("@/lib/storage")
      .then(({ persistAtlasEvent }) => persistAtlasEvent(runId, event))
      .catch(() => undefined);
  }
  return event;
}

export function subscribe(runId: string, listener: (event: AtlasEvent) => void) {
  const state = stateFor(runId);
  state.emitter.on("atlas", listener);
  return () => state.emitter.off("atlas", listener);
}

export function history(runId: string) { return [...stateFor(runId).log]; }
export function hasEvent(runId: string, type: EventKind) {
  return history(runId).some((event) => event.type === type);
}
export function hasPassingProof(runId: string) {
  const events = history(runId);
  let latestVerification = -1;
  for (let index = events.length - 1; index >= 0; index -= 1) {
    if (events[index].type === "verify.result") {
      latestVerification = index;
      break;
    }
  }
  if (latestVerification < 0 || events[latestVerification].payload.passed !== true) return false;
  return events.slice(latestVerification + 1).some((event) => event.type === "patch.ready");
}
export function canRecover(runId: string) {
  const verified = hasPassingProof(runId);
  const recovered = hasEvent(runId, "scenario.recovered");
  return { allowed: verified && !recovered, verified, recovered };
}
export function resetBus(runId: string) { runs.delete(runId); }
