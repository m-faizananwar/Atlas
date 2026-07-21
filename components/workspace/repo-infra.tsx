"use client";

import { useEffect, useState } from "react";
import { Cloud, RotateCcw, ShieldAlert, TriangleAlert, Database } from "lucide-react";
import type { AtlasEvent } from "@/lib/events";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Eyebrow } from "@/components/ui/eyebrow";
import { cn } from "@/lib/utils";
import { useRun } from "@/components/workspace/use-run";

type Result = {
  provider: string;
  proposal: {
    summary: string;
    applicationModel: {
      runtime: string;
      ports: number[];
      needsDatabase: boolean;
      needsObjectStorage: boolean;
      statefulNotes: string;
    };
    terraform: string;
    resources: { address: string; kind: string; purpose: string; stateful: boolean; costBand: string }[];
    destructiveOperations: string[];
    assumptions: string[];
  };
  validation: { status: "passed" | "failed" | "unavailable"; output: string };
  policy: {
    findings: { rule: string; severity: "blocking" | "warning" | "note"; detail: string; evidence: string }[];
    blocking: number;
    statefulResources: string[];
  };
  ready: boolean;
};

/**
 * Infrastructure Architect.
 *
 * The same contract as ProofPatch, applied to deployment: the artifact is not
 * presented as ready until it has been validated and policy-checked. Atlas
 * stops at the plan — applying is the operator's action, in their own account,
 * where the state lives.
 */
export function RepoInfra({ repositories }: { repositories: { fullName: string; archived: boolean }[] }) {
  const usable = repositories.filter((r) => !r.archived);
  const [repo, setRepo] = useState(usable[0]?.fullName ?? "");
  const [provider, setProvider] = useState<"aws" | "gcp" | "azure">("aws");
  const { runId, running, beginRun, setRunning } = useRun("atlas-infra-run");
  const [steps, setSteps] = useState<string[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showHcl, setShowHcl] = useState(false);

  useEffect(() => {
    if (!runId) return;
    const stream = new EventSource(`/api/stream?run=${encodeURIComponent(runId)}`);
    stream.onmessage = (message) => {
      const event = JSON.parse(message.data) as AtlasEvent;
      if (event.type === "infra.progress") setSteps((s) => [...s, String(event.payload.text)]);
      if (event.type === "infra.ready") {
        setResult(event.payload as unknown as Result);
        setRunning(false);
      }
      if (event.type === "atlas.voice" && (event.payload as { tone?: string }).tone === "pain") {
        setError(String((event.payload as { message?: string }).message ?? "Proposal failed"));
        setRunning(false);
      }
    };
    return () => stream.close();
  }, [runId, setRunning]);

  async function start() {
    if (!repo) return;
    const id = beginRun();
    setSteps([]);
    setResult(null);
    setError(null);
    const res = await fetch(`/api/repo/infra?run=${encodeURIComponent(id)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ fullName: repo, provider }),
    });
    if (!res.ok) {
      const detail = await res.json().catch(() => ({}));
      setError(detail.error ?? `Request failed (${res.status})`);
      setRunning(false);
    }
  }

  if (usable.length === 0) return null;

  return (
    <Card className="mt-4 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Eyebrow>Infrastructure Architect</Eyebrow>
          <h3 className="font-display mt-1.5 text-base font-semibold tracking-tight">
            Deployment as a reviewed plan
          </h3>
        </div>
        <Badge tone="warn">Never applied</Badge>
      </div>

      <p className="text-muted-foreground mt-3 text-[13px] leading-relaxed">
        Atlas reads the repository, infers what it actually needs, writes Terraform,
        validates it in a container with no credentials, and checks it for data loss,
        exposure, spend, and privilege. It stops there. You cannot tell from HCL
        whether an apply will update or <span className="text-fail">replace</span> a
        database — that depends on state — so applying stays in your account.
      </p>

      <div className="mt-5 flex flex-wrap items-end gap-3">
        <label className="block min-w-56 flex-1">
          <Eyebrow className="mb-1.5">Repository</Eyebrow>
          <select value={repo} onChange={(e) => setRepo(e.target.value)} disabled={running}
            className="border-border bg-background h-9 w-full rounded-md border px-2 text-[13px]">
            {usable.map((r) => <option key={r.fullName} value={r.fullName}>{r.fullName}</option>)}
          </select>
        </label>
        <label className="block">
          <Eyebrow className="mb-1.5">Provider</Eyebrow>
          <select value={provider} onChange={(e) => setProvider(e.target.value as typeof provider)} disabled={running}
            className="border-border bg-background h-9 rounded-md border px-2 text-[13px]">
            <option value="aws">AWS</option><option value="gcp">GCP</option><option value="azure">Azure</option>
          </select>
        </label>
        <Button onClick={start} disabled={running || !repo}>
          {running ? "Designing…" : <><Cloud className="size-4" /> Propose infrastructure</>}
        </Button>
      </div>

      {error && (
        <div className="border-fail/30 bg-fail/[0.06] mt-5 rounded-lg border p-4">
          <div className="flex items-start gap-2.5">
            <TriangleAlert className="text-fail mt-0.5 size-4 shrink-0" />
            <p className="text-[13px] leading-relaxed">{error}</p>
          </div>
          <Button variant="outline" size="sm" className="mt-3" onClick={start}>
            <RotateCcw className="size-3.5" /> Try again
          </Button>
        </div>
      )}

      {steps.length > 0 && !result && (
        <div className="mt-5 space-y-1.5">
          {steps.slice(-6).map((s, i) => (
            <p key={`${s}-${i}`} className="text-muted-foreground font-mono text-[11px]">
              <span className="text-signal">›</span> {s}
            </p>
          ))}
        </div>
      )}

      {result && (
        <div className="mt-6 space-y-4">
          {/* Destructive operations first — it is what the operator must read. */}
          {result.proposal.destructiveOperations.length > 0 && (
            <div className="border-fail/35 bg-fail/[0.06] rounded-lg border p-4">
              <div className="flex items-center gap-2">
                <Database className="text-fail size-4" />
                <Eyebrow className="text-fail">Would destroy data if replaced</Eyebrow>
              </div>
              <ul className="mt-2.5 space-y-1.5">
                {result.proposal.destructiveOperations.map((op, i) => (
                  <li key={i} className="text-[13px] leading-relaxed">— {op}</li>
                ))}
              </ul>
              <p className="text-muted-foreground mt-3 text-xs leading-relaxed">
                Whether these are created, updated, or replaced depends on your existing
                Terraform state. Run <span className="font-mono">terraform plan</span> in
                your account before applying.
              </p>
            </div>
          )}

          {(() => {
            // Three distinct states, not two: passed+clean is ready; a real
            // validate failure or a blocking policy finding is not-ready; and
            // "unavailable" means the plan is generated but was not validated
            // on this host — which is neither a pass nor a failure.
            const unverified = result.validation.status === "unavailable";
            const tone = result.ready
              ? "border-ok/35 bg-ok/[0.05] text-ok"
              : unverified
                ? "border-warn/35 bg-warn/[0.06] text-warn"
                : "border-fail/35 bg-fail/[0.06] text-fail";
            const line = result.ready
              ? "✓ validated · no blocking policy findings"
              : unverified
                ? `⚠ generated · not validated on this host${result.policy.blocking ? ` · ${result.policy.blocking} blocking finding(s)` : " · no blocking policy findings"}`
                : `✗ not ready · ${result.policy.blocking} blocking finding(s)${result.validation.status === "failed" ? " · terraform validate failed" : ""}`;
            return (
              <div className={cn("rounded-lg border p-4", tone.replace(/text-\S+/, ""))}>
                <p className={cn("font-mono text-[11px] font-semibold", tone.match(/text-\S+/)?.[0])}>{line}</p>
                <p className="text-muted-foreground mt-2 text-[13px] leading-relaxed">
                  {result.proposal.summary}
                </p>
              </div>
            );
          })()}

          {result.policy.findings.length > 0 && (
            <div>
              <Eyebrow>Policy</Eyebrow>
              <div className="mt-2 space-y-2">
                {result.policy.findings.map((f, i) => (
                  <div key={i} className="border-border flex items-start gap-2.5 rounded-lg border p-3">
                    <ShieldAlert className={cn("mt-0.5 size-4 shrink-0",
                      f.severity === "blocking" ? "text-fail" : f.severity === "warning" ? "text-warn" : "text-muted-foreground")} />
                    <div className="min-w-0">
                      <p className="text-[13px]">{f.detail}</p>
                      <p className="text-muted-foreground mt-1 font-mono text-[10px]">
                        {f.rule} · {f.evidence}
                      </p>
                    </div>
                    <Badge tone={f.severity === "blocking" ? "fail" : f.severity === "warning" ? "warn" : "neutral"}>
                      {f.severity}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}

          <InfraDiagram result={result} />

          <div>
            <Eyebrow>Resources ({result.proposal.resources.length})</Eyebrow>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {result.proposal.resources.map((r) => (
                <div key={r.address} className="border-border rounded-lg border p-3">
                  <p className="font-mono text-[11px]">{r.address}</p>
                  <p className="text-muted-foreground mt-1 text-xs leading-relaxed">{r.purpose}</p>
                  <div className="mt-2 flex gap-1.5">
                    <Badge tone="neutral">{r.kind}</Badge>
                    <Badge tone={r.costBand === "free" || r.costBand === "low" ? "ok" : "warn"}>{r.costBand}</Badge>
                    {r.stateful && <Badge tone="fail">stateful</Badge>}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <button onClick={() => setShowHcl(!showHcl)}
              className="text-signal font-mono text-[11px] hover:underline">
              {showHcl ? "Hide" : "Show"} Terraform ({result.proposal.terraform.split("\n").length} lines)
            </button>
            {showHcl && (
              <pre className="border-border bg-background/80 mt-2 max-h-96 overflow-auto rounded-lg border p-4 font-mono text-[11px] leading-relaxed">
                {result.proposal.terraform}
              </pre>
            )}
          </div>

          {result.proposal.assumptions.length > 0 && (
            <div>
              <Eyebrow>Assumptions</Eyebrow>
              <ul className="mt-2 space-y-1">
                {result.proposal.assumptions.map((a, i) => (
                  <li key={i} className="text-muted-foreground text-xs leading-relaxed">— {a}</li>
                ))}
              </ul>
            </div>
          )}

          <p className="border-border text-muted-foreground border-t pt-4 font-mono text-[10px] leading-relaxed">
            Atlas has not applied anything and holds no cloud credentials. Copy the
            configuration into your own repository and apply it from an account where
            you can inspect the plan.
          </p>
        </div>
      )}
    </Card>
  );
}

type Res = Result["proposal"]["resources"][number];

/** Which architecture tier a resource's kind belongs to. */
function tierOf(kind: string): "network" | "compute" | "data" | "security" | "observability" {
  const k = kind.toLowerCase();
  if (/(network|networking|edge|ingress|dns|cdn|load)/.test(k)) return "network";
  if (/(storage|database|data|cache|queue|bucket)/.test(k)) return "data";
  if (/(identity|security|iam|secret|kms|encrypt|auth)/.test(k)) return "security";
  if (/(observ|logging|monitor|metric|trace)/.test(k)) return "observability";
  return "compute";
}

/** "aws_ecs_service.engine" → "ecs service" — a label a human can scan. */
function shortLabel(address: string): string {
  const type = address.split(".")[0].replace(/^(aws|google|googlecloud|azurerm|azure)_/i, "");
  return type.replace(/_/g, " ");
}

/**
 * A plain-language picture of the proposed architecture, drawn from the real
 * resources. The request path reads left to right — Internet → edge → compute →
 * data — with security and observability shown as the supporting plane they are.
 * Everything here is derived from the generated plan; nothing is invented.
 */
function InfraDiagram({ result }: { result: Result }) {
  const rs = result.proposal.resources;
  const of = (t: string) => rs.filter((r: Res) => tierOf(r.kind) === t);
  const network = of("network");
  const compute = of("compute");
  const data = of("data");
  const security = of("security");
  const observability = of("observability");
  const externalDb = result.proposal.applicationModel.needsDatabase && data.length === 0;

  const flow: { label: string; items: string[]; muted?: boolean }[] = [
    { label: "Internet", items: ["users · HTTPS"], muted: true },
  ];
  if (network.length) flow.push({ label: "Edge", items: network.map((r: Res) => shortLabel(r.address)) });
  if (compute.length) flow.push({ label: "Compute", items: compute.map((r: Res) => shortLabel(r.address)) });
  if (data.length) flow.push({ label: "Data", items: data.map((r: Res) => shortLabel(r.address)) });
  else if (externalDb) flow.push({ label: "Data · external", items: ["managed database"], muted: true });

  return (
    <div>
      <Eyebrow>Architecture</Eyebrow>
      <div className="border-border mt-2 overflow-x-auto rounded-lg border p-4">
        <div className="flex min-w-max items-stretch gap-2">
          {flow.map((node, i) => (
            <div key={node.label} className="flex items-stretch gap-2">
              <div
                className={cn(
                  "min-w-[128px] rounded-lg border p-3",
                  node.muted ? "border-border bg-background/40" : "border-signal/30 bg-signal/[0.04]",
                )}
              >
                <p className="text-muted-foreground font-mono text-[9px] tracking-wider uppercase">
                  {node.label}
                </p>
                <div className="mt-1.5 space-y-1">
                  {node.items.map((it) => (
                    <p key={it} className="text-foreground/85 font-mono text-[11px] leading-tight">
                      {it}
                    </p>
                  ))}
                </div>
              </div>
              {i < flow.length - 1 && (
                <div className="text-muted-foreground flex items-center px-0.5 text-sm">→</div>
              )}
            </div>
          ))}
        </div>
        {(security.length > 0 || observability.length > 0) && (
          <div className="border-border mt-3 flex flex-wrap gap-x-8 gap-y-3 border-t pt-3">
            {security.length > 0 && (
              <div>
                <p className="text-muted-foreground font-mono text-[9px] tracking-wider uppercase">
                  Security &amp; identity
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {security.map((r: Res) => (
                    <Badge key={r.address} tone="neutral">{shortLabel(r.address)}</Badge>
                  ))}
                </div>
              </div>
            )}
            {observability.length > 0 && (
              <div>
                <p className="text-muted-foreground font-mono text-[9px] tracking-wider uppercase">
                  Observability
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {observability.map((r: Res) => (
                    <Badge key={r.address} tone="neutral">{shortLabel(r.address)}</Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
