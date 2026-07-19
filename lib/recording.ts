import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { emit, subscribe } from "@/lib/bus";
import type { AtlasEvent, EventKind } from "@/lib/events";

type RecordedEvent = { delayMs: number; type: EventKind; payload: Record<string, unknown> };
const RECORDING_DIR = path.join(process.cwd(), "sample-data", "recordings");

export async function replayRecording(runId: string, stage: string) {
  const content = await readFile(path.join(RECORDING_DIR, `${stage}.jsonl`), "utf8");
  const events = content.split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line) as RecordedEvent);
  for (const event of events) {
    if (event.delayMs > 0) await new Promise((resolve) => setTimeout(resolve, event.delayMs));
    emit(runId, event.type, event.payload);
  }
}

export async function recordStage<T>(runId: string, stage: string, task: () => Promise<T>) {
  const captured: RecordedEvent[] = [];
  let previous = Date.now();
  const unsubscribe = subscribe(runId, (event: AtlasEvent) => {
    const now = Date.now();
    captured.push({ delayMs: Math.min(now - previous, 5_000), type: event.type, payload: redact(event.payload) });
    previous = now;
  });
  try {
    return await task();
  } finally {
    unsubscribe();
    await mkdir(RECORDING_DIR, { recursive: true });
    await writeFile(path.join(RECORDING_DIR, `${stage}.jsonl`), `${captured.map((event) => JSON.stringify(event)).join("\n")}\n`, "utf8");
  }
}

function redact(payload: Record<string, unknown>) {
  const workspace = process.cwd().replaceAll("\\", "/");
  return JSON.parse(JSON.stringify(payload).replaceAll(workspace, "<workspace>")) as Record<string, unknown>;
}
