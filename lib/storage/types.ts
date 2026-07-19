import type { AtlasEvent } from "@/lib/events";

export type StoredMemory = {
  id: string;
  content: string;
  fingerprint: string | null;
  metadata: Record<string, unknown>;
  createdAt: number;
};

export interface AtlasStore {
  appendEvent(runId: string, event: AtlasEvent): Promise<void>;
  findSimilarMemories(scopeKey: string, fingerprint: string, limit?: number): Promise<StoredMemory[]>;
  releaseRun?(runId: string): void;
}
