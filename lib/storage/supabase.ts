import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { AtlasEvent } from "@/lib/events";
import { atlasMode } from "@/lib/runtime";
import { createAdminClient } from "@/lib/supabase/admin";
import { evidenceRows, incidentFingerprint, postmortemMarkdown } from "./projection";
import type { AtlasStore, StoredMemory } from "./types";

type RunContext = {
  runDatabaseId?: string;
  incidentDatabaseId?: string;
  patchDatabaseId?: string;
  incidentExternalId?: string;
  incidentTitle?: string;
  rootCause?: Record<string, unknown>;
  evidenceCount: number;
};

function text(value: unknown, fallback: string) {
  return typeof value === "string" && value.trim() ? value : fallback;
}

function records(value: unknown) {
  return value && typeof value === "object" ? value as Record<string, unknown> : {};
}

export class SupabaseAtlasStore implements AtlasStore {
  private readonly contexts = new Map<string, RunContext>();

  constructor(private readonly client: SupabaseClient) {}

  private context(runId: string) {
    let context = this.contexts.get(runId);
    if (!context) {
      context = { evidenceCount: 0 };
      this.contexts.set(runId, context);
    }
    return context;
  }

  releaseRun(runId: string) {
    this.contexts.delete(runId);
  }

  private async ensureRun(runId: string, event: AtlasEvent) {
    const context = this.context(runId);
    if (context.runDatabaseId) return context.runDatabaseId;
    const { data, error } = await this.client
      .from("runs")
      .upsert({
        public_id: runId,
        mode: atlasMode(),
        status: "active",
        updated_at: new Date(event.ts).toISOString(),
      }, { onConflict: "public_id" })
      .select("id")
      .single();
    if (error || !data?.id) throw error || new Error("Supabase did not return a run ID.");
    context.runDatabaseId = String(data.id);
    return context.runDatabaseId;
  }

  private async ensureIncident(runId: string, event: AtlasEvent) {
    const context = this.context(runId);
    if (context.incidentDatabaseId) return context.incidentDatabaseId;
    const runDatabaseId = await this.ensureRun(runId, event);
    const { data, error } = await this.client
      .from("incidents")
      .select("id,external_id,summary,root_cause")
      .eq("run_id", runDatabaseId)
      .order("started_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    if (!data?.id) return null;
    context.incidentDatabaseId = String(data.id);
    context.incidentExternalId = text(data.external_id, "incident");
    context.incidentTitle = text(data.summary, "Atlas incident");
    context.rootCause = records(data.root_cause);
    return context.incidentDatabaseId;
  }

  private async ensurePatch(runId: string, event: AtlasEvent) {
    const context = this.context(runId);
    if (context.patchDatabaseId) return context.patchDatabaseId;
    const incidentId = await this.ensureIncident(runId, event);
    if (!incidentId) return null;
    const { data, error } = await this.client
      .from("patches")
      .select("id")
      .eq("incident_id", incidentId)
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    if (!data?.id) return null;
    context.patchDatabaseId = String(data.id);
    return context.patchDatabaseId;
  }

  async appendEvent(runId: string, event: AtlasEvent) {
    const context = this.context(runId);
    const runDatabaseId = await this.ensureRun(runId, event);
    const occurredAt = new Date(event.ts).toISOString();
    const { error: eventError } = await this.client.from("events").upsert({
      run_id: runDatabaseId,
      seq: event.seq,
      event_type: event.type,
      payload: event.payload,
      occurred_at: occurredAt,
    }, { onConflict: "run_id,seq" });
    if (eventError) throw eventError;

    if (event.type === "incident.detected") {
      const externalId = text(event.payload.title, "INC-ATLAS");
      const { data, error } = await this.client.from("incidents").upsert({
        run_id: runDatabaseId,
        external_id: externalId,
        synthetic: true,
        severity: text(event.payload.severity, "SEV-1"),
        status: "open",
        summary: text(event.payload.summary, "Atlas detected a synthetic incident."),
        started_at: occurredAt,
      }, { onConflict: "run_id,external_id" }).select("id").single();
      if (error || !data?.id) throw error || new Error("Supabase did not return an incident ID.");
      context.incidentDatabaseId = String(data.id);
      context.incidentExternalId = externalId;
      context.incidentTitle = text(event.payload.summary, externalId);
    }

    if (event.type === "timeline.updated") {
      const incidentId = await this.ensureIncident(runId, event);
      if (incidentId) {
        const rootCause = records(event.payload.rootCause);
        context.rootCause = rootCause;
        const { error } = await this.client.from("incidents").update({ root_cause: rootCause }).eq("id", incidentId);
        if (error) throw error;
        const rows = evidenceRows(event).map((row) => ({ ...row, incident_id: incidentId }));
        if (rows.length) {
          const { error: evidenceError } = await this.client
            .from("evidence")
            .upsert(rows, { onConflict: "incident_id,evidence_key" });
          if (evidenceError) throw evidenceError;
          context.evidenceCount = rows.length;
        }
      }
    }

    if (event.type === "patch.candidate" || event.type === "patch.ready") {
      const incidentId = await this.ensureIncident(runId, event);
      if (incidentId) {
        const { data, error } = await this.client.from("patches").upsert({
          incident_id: incidentId,
          summary: text(event.payload.summary, "Atlas ProofPatch candidate"),
          files_changed: Array.isArray(event.payload.files) ? event.payload.files : [],
          diff: text(event.payload.diff, "No diff recorded."),
          blast_radius: text(event.payload.blastRadius, "unknown"),
        }, { onConflict: "incident_id" }).select("id").single();
        if (error || !data?.id) throw error || new Error("Supabase did not return a patch ID.");
        context.patchDatabaseId = String(data.id);
      }
    }

    if (event.type === "verify.result") {
      const patchId = await this.ensurePatch(runId, event);
      if (patchId) {
        const passed = event.payload.passed === true;
        const { error } = await this.client.from("verifications").upsert({
          patch_id: patchId,
          failed_before: true,
          passed_after: passed,
          tests: Array.isArray(event.payload.tests) ? event.payload.tests : [],
          output: passed ? "Incident regression failed before and passed after remediation." : "Candidate failed the proof gate.",
          verified_at: occurredAt,
        }, { onConflict: "patch_id" });
        if (error) throw error;
      }
    }

    if (event.type === "scenario.recovered") {
      const incidentId = await this.ensureIncident(runId, event);
      if (incidentId) {
        const { error } = await this.client.from("incidents").update({ status: "recovered", recovered_at: occurredAt }).eq("id", incidentId);
        if (error) throw error;
      }
      const { error: runError } = await this.client.from("runs").update({ status: "recovered", updated_at: occurredAt }).eq("id", runDatabaseId);
      if (runError) throw runError;
    }

    if (event.type === "postmortem.ready") {
      const incidentId = await this.ensureIncident(runId, event);
      if (incidentId) {
        const title = text(event.payload.title, context.incidentTitle || "Atlas incident postmortem");
        const incidentExternalId = text(event.payload.id, context.incidentExternalId || "incident");
        const markdown = postmortemMarkdown({
          title,
          incidentId: incidentExternalId,
          rootCause: context.rootCause,
          recoveredAt: occurredAt,
        });
        const { error: postmortemError } = await this.client.from("postmortems").upsert({
          incident_id: incidentId,
          title,
          markdown,
        }, { onConflict: "incident_id" });
        if (postmortemError) throw postmortemError;
        const fingerprint = incidentFingerprint({ rootCause: context.rootCause });
        const { error: memoryError } = await this.client.from("memories").upsert({
          incident_id: incidentId,
          scope_key: "demo:synthetic:v1",
          memory_type: "root_cause_pattern",
          content: text(context.rootCause?.statement, title),
          fingerprint,
          metadata: {
            synthetic: true,
            confidence: context.rootCause?.confidence ?? null,
            evidenceCount: context.evidenceCount,
            runPublicId: runId,
          },
        }, { onConflict: "incident_id,memory_type" });
        if (memoryError) throw memoryError;
      }
    }
  }

  async findSimilarMemories(scopeKey: string, fingerprint: string, limit = 5): Promise<StoredMemory[]> {
    const { data, error } = await this.client
      .from("memories")
      .select("id,content,fingerprint,metadata,created_at")
      .eq("scope_key", scopeKey)
      .eq("fingerprint", fingerprint)
      .order("created_at", { ascending: false })
      .limit(Math.max(1, Math.min(limit, 20)));
    if (error) throw error;
    return (data || []).map((memory) => ({
      id: String(memory.id),
      content: String(memory.content),
      fingerprint: memory.fingerprint ? String(memory.fingerprint) : null,
      metadata: records(memory.metadata),
      createdAt: new Date(memory.created_at).getTime(),
    }));
  }
}

export function createSupabaseAtlasStore() {
  const client = createAdminClient();
  return client ? new SupabaseAtlasStore(client) : null;
}
