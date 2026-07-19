import "server-only";

import type { AtlasEvent } from "@/lib/events";
import { createSupabaseAtlasStore } from "./supabase";
import type { AtlasStore } from "./types";

const storageRuntime = globalThis as typeof globalThis & {
  __atlasStore?: AtlasStore | null;
  __atlasPersistenceQueues?: Map<string, Promise<void>>;
  __atlasPersistenceErrors?: Map<string, string>;
};

function store() {
  if (storageRuntime.__atlasStore === undefined) {
    storageRuntime.__atlasStore = process.env.ATLAS_STORAGE === "supabase"
      ? createSupabaseAtlasStore()
      : null;
  }
  return storageRuntime.__atlasStore;
}

const queues = storageRuntime.__atlasPersistenceQueues ??= new Map();
const errors = storageRuntime.__atlasPersistenceErrors ??= new Map();

export function persistAtlasEvent(runId: string, event: AtlasEvent) {
  const adapter = store();
  if (!adapter) return Promise.resolve();
  const previous = queues.get(runId) ?? Promise.resolve();
  const next = previous
    .catch(() => undefined)
    .then(() => adapter.appendEvent(runId, event))
    .then(() => { errors.delete(runId); })
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : "Supabase persistence failed";
      errors.set(runId, message.slice(0, 240));
    });
  queues.set(runId, next);
  return next;
}

export async function flushAtlasPersistence(runId: string) {
  await queues.get(runId);
  const error = errors.get(runId);
  queues.delete(runId);
  errors.delete(runId);
  store()?.releaseRun?.(runId);
  return { ok: !error, error };
}

export async function findSimilarMemories(scopeKey: string, fingerprint: string, limit = 5) {
  const adapter = store();
  return adapter ? adapter.findSimilarMemories(scopeKey, fingerprint, limit) : [];
}
