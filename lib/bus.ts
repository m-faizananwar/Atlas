import { EventEmitter } from "node:events";
import type { AtlasEvent, EventKind } from "@/lib/events";

const emitter = new EventEmitter();
emitter.setMaxListeners(100);
let sequence = 0;
const log: AtlasEvent[] = [];

export function emit(type: EventKind, payload: Record<string, unknown> = {}) {
  const event: AtlasEvent = { id: `atlas-${++sequence}`, type, ts: Date.now(), payload };
  log.push(event);
  emitter.emit("atlas", event);
  return event;
}

export function subscribe(listener: (event: AtlasEvent) => void) {
  emitter.on("atlas", listener);
  return () => emitter.off("atlas", listener);
}

export function history() { return [...log]; }
export function resetBus() { log.splice(0); sequence = 0; }
