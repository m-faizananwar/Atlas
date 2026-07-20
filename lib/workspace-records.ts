import "server-only";
import { randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { recordLocalIncident, readLocalActivity } from "@/lib/auth/local";

/**
 * Durable incident and memory records for an authenticated workspace.
 *
 * /app/incidents and /app/memory rendered empty for every user because nothing
 * ever wrote to either table. The control-room run is scoped to an opaque run
 * ID and held in memory, with no workspace binding — so a completed
 * investigation could not be attributed to a workspace even in principle.
 *
 * This is that binding. It is written once, at the end of a run, from the
 * server: the browser reports that a run finished and the server rereads the
 * run's own event log to decide what to persist. The client does not supply the
 * incident's contents.
 *
 * That direction matters. If the browser could post an incident body, the
 * incident log would stop being evidence and become user input — and the whole
 * product rests on the claim that what Atlas records actually happened.
 */

export type WorkspaceActivity = {
  incidents: Array<{
    id: string;
    title: string;
    status: string;
    severity: string;
    rootCause: string;
    createdAt: number;
  }>;
  memories: Array<{
    id: string;
    title: string;
    summary: string;
    evidenceCount: number;
    confidence: number;
    createdAt: number;
  }>;
};

const EMPTY: WorkspaceActivity = { incidents: [], memories: [] };

/** What a finished run contributes, derived server-side from its event log. */
export type RunOutcome = {
  runId: string;
  title: string;
  severity: string;
  status: string;
  rootCause: string;
  /** Null when the run never reached a verified recovery. */
  memory: { title: string; summary: string; evidenceCount: number; confidence: number } | null;
  startedAt: number;
};

export async function readWorkspaceActivity(
  provider: "local" | "supabase",
  workspaceId: string,
): Promise<WorkspaceActivity> {
  if (provider === "local") return readLocalActivity(workspaceId);

  const admin = createAdminClient();
  if (!admin) return EMPTY;

  const incidentResult = await admin
    .from("incidents")
    .select("id,external_id,severity,status,summary,root_cause,started_at")
    .eq("workspace_id", workspaceId)
    .order("started_at", { ascending: false })
    .limit(50);

  const incidents = incidentResult.data || [];
  if (incidents.length === 0) return EMPTY;

  const memoryResult = await admin
    .from("memories")
    .select("id,incident_id,memory_type,content,metadata,created_at")
    .in(
      "incident_id",
      incidents.map((incident) => incident.id),
    )
    .order("created_at", { ascending: false })
    .limit(50);

  return {
    incidents: incidents.map((incident) => ({
      id: String(incident.id),
      title: String(incident.summary || incident.external_id),
      status: String(incident.status),
      severity: String(incident.severity),
      // root_cause is jsonb; the readable statement lives under `statement`.
      rootCause:
        (incident.root_cause as { statement?: string } | null)?.statement ||
        "Cause not recorded.",
      createdAt: Date.parse(String(incident.started_at)),
    })),
    memories: (memoryResult.data || []).map((memory) => {
      const metadata = (memory.metadata || {}) as {
        title?: string;
        evidenceCount?: number;
        confidence?: number;
      };
      return {
        id: String(memory.id),
        title: String(metadata.title || memory.memory_type),
        summary: String(memory.content),
        evidenceCount: Number(metadata.evidenceCount ?? 0),
        confidence: Number(metadata.confidence ?? 0),
        createdAt: Date.parse(String(memory.created_at)),
      };
    }),
  };
}

/**
 * Persist one finished run to a workspace.
 *
 * Idempotent per (workspace, run): a reconnecting browser or a double-posted
 * completion must not produce two incidents for one investigation. Local uses
 * the run ID as the primary key; Supabase relies on the existing
 * (run_id, external_id) uniqueness.
 *
 * A failure here is logged and swallowed by the caller — a workspace that
 * cannot record an incident is a degraded workspace, not a reason to fail the
 * run the operator just supervised.
 */
export async function recordRunOutcome(input: {
  provider: "local" | "supabase";
  workspaceId: string;
  outcome: RunOutcome;
}): Promise<boolean> {
  const { provider, workspaceId, outcome } = input;

  if (provider === "local") {
    return recordLocalIncident({
      workspaceId,
      runId: outcome.runId,
      title: outcome.title,
      status: outcome.status,
      severity: outcome.severity,
      rootCause: outcome.rootCause,
      createdAt: outcome.startedAt,
      memory: outcome.memory,
    });
  }

  const admin = createAdminClient();
  if (!admin) return false;

  // incidents.run_id references runs(id), so the run must exist first. The
  // sandbox creates these rows; a workspace run may not have one yet.
  const runResult = await admin
    .from("runs")
    .upsert(
      { public_id: outcome.runId, mode: "live", status: "complete" },
      { onConflict: "public_id" },
    )
    .select("id")
    .single();
  if (!runResult.data?.id) return false;

  const incidentResult = await admin
    .from("incidents")
    .upsert(
      {
        run_id: runResult.data.id,
        workspace_id: workspaceId,
        external_id: outcome.runId,
        synthetic: true,
        severity: outcome.severity,
        status: outcome.status,
        summary: outcome.title,
        root_cause: { statement: outcome.rootCause },
        started_at: new Date(outcome.startedAt).toISOString(),
      },
      { onConflict: "run_id,external_id" },
    )
    .select("id")
    .single();
  if (!incidentResult.data?.id) return false;

  if (outcome.memory) {
    await admin.from("memories").upsert(
      {
        incident_id: incidentResult.data.id,
        // Workspace incidents must never share the demo scope — a matching
        // fingerprint would otherwise surface one workspace's memory in
        // another run. See the scoped-memory decision in the log.
        scope_key: `workspace:${workspaceId}`,
        memory_type: "postmortem",
        content: outcome.memory.summary,
        metadata: {
          title: outcome.memory.title,
          evidenceCount: outcome.memory.evidenceCount,
          confidence: outcome.memory.confidence,
        },
      },
      { onConflict: "incident_id,memory_type" },
    );
  }

  return true;
}

/** Stable id for a locally-stored incident, so re-posting is a no-op. */
export function localIncidentId(runId: string) {
  return `incident-${runId}`;
}

/** Only used where a caller needs an id without a run (currently none). */
export function newRecordId() {
  return randomUUID();
}
