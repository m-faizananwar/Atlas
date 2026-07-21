"use client";

import { useEffect, useRef, useState } from "react";
import {
  CircleCheck,
  GitPullRequest,
  Loader2,
  RotateCcw,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
  TriangleAlert,
} from "lucide-react";
import type { AtlasEvent } from "@/lib/events";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Eyebrow } from "@/components/ui/eyebrow";
import { cn } from "@/lib/utils";
import { useRun } from "@/components/workspace/use-run";

type Finding = {
  title: string;
  severity: "critical" | "high" | "medium" | "low";
  file: string;
  line: number | null;
  evidence: string;
  failureMode: string;
  productionSymptom: string;
  suggestedFix: string;
  category: string;
  blastRadius: string;
};

type Analysis = {
  summary: string;
  riskScore: number;
  findings: Finding[];
  ruledOut: { observation: string; why: string }[];
};

const SEVERITY_TONE = {
  critical: "fail",
  high: "fail",
  medium: "warn",
  low: "neutral",
} as const;

// Categories that rarely reduce to a deterministic failing test. The button
// still works on them; this just sets the expectation before a slow run.
const HARD_TO_PROVE = new Set([
  "race-condition",
  "config-fragility",
  "cache-invalidation",
  "missing-timeout",
]);

type ProveState = {
  stage?: string;
  proofLines: string[];
  review?: { verdict: string; confidence: number; summary: string };
  result?: { status: string; reason?: string; pullRequestUrl?: string; error?: string };
};

const STAGE_LABEL: Record<string, string> = {
  starting: "Starting…",
  "deriving-test": "Deriving a failing test…",
  reproducing: "Reproducing the risk…",
  repairing: "Repairing the source…",
  reviewing: "Reviewing the fix…",
  "opening-pr": "Opening a draft PR…",
};

/** Stable per-finding id echoed by the server so it can route events back. */
const findingKey = (finding: Finding, index: number) =>
  `${finding.file}:${finding.line ?? 0}:${index}`;

/**
 * Release Commander — find production fragility before it fires.
 *
 * ProofPatch waits for a failure. This looks for the failure that has not
 * happened yet, and says what it will look like when it does.
 */
export function RepoAnalysis({
  repositories,
  proofEnabled = false,
}: {
  repositories: { fullName: string; archived: boolean }[];
  /** Whether this host can clone + execute (proof-gated PRs require it). */
  proofEnabled?: boolean;
}) {
  const usable = repositories.filter((r) => !r.archived);
  const [repo, setRepo] = useState(usable[0]?.fullName ?? "");
  const { runId, running, beginRun, setRunning } = useRun("atlas-analyze-run");
  const [steps, setSteps] = useState<string[]>([]);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(0);

  // The proof-gated PR pipeline runs on its own run id (persisted separately)
  // so its progress survives tab switches like the analysis does.
  const proveRun = useRun("atlas-prove-run");
  const [proofs, setProofs] = useState<Record<string, ProveState>>({});
  const [batch, setBatch] = useState<{ index: number; total: number } | null>(null);
  const proveTotalRef = useRef(0);
  const proveDoneRef = useRef(0);

  useEffect(() => {
    if (!runId) return;
    const stream = new EventSource(`/api/stream?run=${encodeURIComponent(runId)}`);
    stream.onmessage = (message) => {
      const event = JSON.parse(message.data) as AtlasEvent;
      if (event.type === "analysis.progress") {
        setSteps((s) => [...s, String(event.payload.text)]);
      }
      if (event.type === "analysis.ready") {
        setAnalysis((event.payload as { analysis: Analysis }).analysis);
        setRunning(false);
      }
      if (event.type === "atlas.voice" && (event.payload as { tone?: string }).tone === "pain") {
        setError(String((event.payload as { message?: string }).message ?? "Analysis failed"));
        setRunning(false);
      }
    };
    return () => stream.close();
  }, [runId, setRunning]);

  // Prove-pipeline stream: route every prove.* event to its finding by id.
  useEffect(() => {
    if (!proveRun.runId) return;
    const stream = new EventSource(`/api/stream?run=${encodeURIComponent(proveRun.runId)}`);
    stream.onmessage = (message) => {
      const event = JSON.parse(message.data) as AtlasEvent;
      const p = event.payload as Record<string, unknown>;
      const fid = String(p.findingId ?? "");
      const upd = (fn: (s: ProveState) => ProveState) =>
        setProofs((prev) => ({ ...prev, [fid]: fn(prev[fid] ?? { proofLines: [] }) }));
      switch (event.type) {
        case "prove.finding.started":
          upd(() => ({ stage: "starting", proofLines: [] }));
          break;
        case "prove.stage":
          upd((s) => ({ ...s, stage: String(p.stage) }));
          break;
        case "prove.proof.line":
          upd((s) => ({ ...s, proofLines: [...s.proofLines, String(p.line)] }));
          break;
        case "prove.review":
          upd((s) => ({
            ...s,
            review: { verdict: String(p.verdict), confidence: Number(p.confidence), summary: String(p.summary) },
          }));
          break;
        case "prove.finding.result":
          upd((s) => ({
            ...s,
            stage: undefined,
            result: {
              status: String(p.status),
              reason: p.reason ? String(p.reason) : undefined,
              pullRequestUrl: p.pullRequestUrl ? String(p.pullRequestUrl) : undefined,
              error: p.error ? String(p.error) : undefined,
            },
          }));
          proveDoneRef.current += 1;
          if (proveDoneRef.current >= proveTotalRef.current) proveRun.setRunning(false);
          break;
        case "prove.batch.progress":
          setBatch({ index: Number(p.index), total: Number(p.total) });
          break;
      }
    };
    return () => stream.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proveRun.runId]);

  async function start() {
    if (!repo) return;
    const id = beginRun();
    setSteps([]);
    setAnalysis(null);
    setError(null);
    const res = await fetch(`/api/repo/analyze?run=${encodeURIComponent(id)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ fullName: repo }),
    });
    if (!res.ok) {
      const detail = await res.json().catch(() => ({}));
      setError(detail.error ?? `Request failed (${res.status})`);
      setRunning(false);
    }
  }

  // Prove (and, if proven, propose a fix for) a set of findings. A single
  // finding is a batch of one; the server proves them sequentially.
  async function proveFindings(items: { finding: Finding; index: number }[]) {
    if (!items.length || proveRun.running) return;
    const id = proveRun.beginRun();
    proveTotalRef.current = items.length;
    proveDoneRef.current = 0;
    setBatch({ index: 0, total: items.length });
    setProofs((prev) => {
      const next = { ...prev };
      for (const it of items) delete next[findingKey(it.finding, it.index)];
      return next;
    });
    const res = await fetch(`/api/repo/prove-finding?run=${encodeURIComponent(id)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        fullName: repo,
        findings: items.map((it) => ({ findingId: findingKey(it.finding, it.index), finding: it.finding })),
      }),
    });
    if (!res.ok) {
      const detail = await res.json().catch(() => ({}));
      setError(detail.error ?? `Request failed (${res.status})`);
      proveRun.setRunning(false);
    }
  }

  if (usable.length === 0) return null;

  const risk = analysis?.riskScore ?? 0;
  const riskTone = risk >= 76 ? "fail" : risk >= 51 ? "warn" : risk >= 21 ? "signal" : "ok";

  return (
    <Card className="mt-4 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Eyebrow>Release Commander</Eyebrow>
          <h3 className="font-display mt-1.5 text-base font-semibold tracking-tight">
            Find the failure before production does
          </h3>
        </div>
        <Badge tone="signal">Read-only</Badge>
      </div>

      <p className="text-muted-foreground mt-3 text-[13px] leading-relaxed">
        ProofPatch waits for something to break. This reads the codebase and reports
        where it is likely to break first - with the code quoted, the failure
        mechanism, and what you would actually see on the alert. Nothing is cloned
        or executed.
      </p>

      <div className="mt-5 flex flex-wrap items-end gap-3">
        <label className="block min-w-56 flex-1">
          <Eyebrow className="mb-1.5">Repository</Eyebrow>
          <select
            value={repo}
            onChange={(e) => setRepo(e.target.value)}
            disabled={running}
            className="border-border bg-background h-9 w-full rounded-md border px-2 text-[13px]"
          >
            {usable.map((r) => (
              <option key={r.fullName} value={r.fullName}>{r.fullName}</option>
            ))}
          </select>
        </label>
        <Button onClick={start} disabled={running || !repo}>
          {running ? "Analyzing…" : <><ScanSearch className="size-4" /> Analyze codebase</>}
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

      {steps.length > 0 && !analysis && (
        <div className="mt-5 space-y-1.5">
          {steps.slice(-8).map((s, i) => (
            <p key={`${s}-${i}`} className="text-muted-foreground font-mono text-[11px]">
              <span className="text-signal">›</span> {s}
            </p>
          ))}
        </div>
      )}

      {analysis && (
        <div className="mt-6">
          <div className="border-border bg-background/60 flex flex-wrap items-center gap-4 rounded-lg border p-4">
            <div>
              <Eyebrow>Risk score</Eyebrow>
              <p className={cn(
                "mt-1 text-2xl font-semibold tabular-nums",
                riskTone === "fail" && "text-fail",
                riskTone === "warn" && "text-warn",
                riskTone === "signal" && "text-signal",
                riskTone === "ok" && "text-ok",
              )}>
                {risk}<span className="text-muted-foreground text-sm font-normal">/100</span>
              </p>
            </div>
            <p className="text-muted-foreground min-w-64 flex-1 text-[13px] leading-relaxed">
              {analysis.summary}
            </p>
          </div>

          {analysis.findings.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <Eyebrow>{analysis.findings.length} finding{analysis.findings.length === 1 ? "" : "s"}</Eyebrow>
              {proofEnabled ? (
                <div className="flex items-center gap-3">
                  {proveRun.running && batch && (
                    <span className="text-muted-foreground font-mono text-[11px]">
                      Proving {batch.index} of {batch.total}…
                    </span>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={proveRun.running}
                    onClick={() =>
                      proveFindings(analysis.findings.slice(0, 8).map((finding, index) => ({ finding, index })))
                    }
                  >
                    {proveRun.running ? <Loader2 className="size-3.5 animate-spin" /> : <ShieldCheck className="size-3.5" />}
                    Prove all findings
                  </Button>
                </div>
              ) : (
                <span className="text-muted-foreground text-[11px]">
                  Proving fixes needs a host with execution enabled
                </span>
              )}
            </div>
          )}

          <div className="mt-3 space-y-2">
            {analysis.findings.map((finding, i) => (
              <div key={`${finding.file}-${i}`} className="border-border overflow-hidden rounded-lg border">
                <button
                  onClick={() => setOpen(open === i ? null : i)}
                  className="hover:bg-accent/40 flex w-full items-start gap-3 p-4 text-left transition-colors"
                >
                  <ShieldAlert className={cn(
                    "mt-0.5 size-4 shrink-0",
                    finding.severity === "critical" || finding.severity === "high" ? "text-fail" : "text-warn",
                  )} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-medium">{finding.title}</p>
                    <p className="text-muted-foreground mt-1 font-mono text-[10px]">
                      {finding.file}{finding.line ? `:${finding.line}` : ""} · {finding.category} · blast radius: {finding.blastRadius}
                    </p>
                  </div>
                  <Badge tone={SEVERITY_TONE[finding.severity]}>{finding.severity}</Badge>
                </button>

                {open === i && (
                  <div className="border-border bg-background/60 space-y-3 border-t p-4">
                    <Detail label="The code">
                      <pre className="border-border bg-background mt-1.5 overflow-auto rounded border p-3 font-mono text-[11px] leading-relaxed">
                        {finding.evidence}
                      </pre>
                    </Detail>
                    <Detail label="What goes wrong">{finding.failureMode}</Detail>
                    <Detail label="What you would see in production">
                      <span className="text-warn">{finding.productionSymptom}</span>
                    </Detail>
                    <Detail label="Suggested fix">{finding.suggestedFix}</Detail>
                    {proofEnabled && (
                      <ProvePanel
                        state={proofs[findingKey(finding, i)]}
                        running={proveRun.running}
                        hardToProve={HARD_TO_PROVE.has(finding.category)}
                        onProve={() => proveFindings([{ finding, index: i }])}
                      />
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {analysis.ruledOut.length > 0 && (
            <div className="mt-4">
              <Eyebrow>Considered and ruled out</Eyebrow>
              <div className="mt-2 space-y-1.5">
                {analysis.ruledOut.map((item, i) => (
                  <p key={i} className="text-muted-foreground text-xs leading-relaxed">
                    <span className="line-through">{item.observation}</span> - {item.why}
                  </p>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <Eyebrow>{label}</Eyebrow>
      <div className="mt-1 text-xs leading-relaxed">{children}</div>
    </div>
  );
}

/**
 * Per-finding proof control. Turning a prediction into a fix is gated on a real
 * red→green proof and a reviewer, so this surfaces four honest outcomes: a draft
 * PR, "unproven" (couldn't reproduce — no PR), "reviewer blocked", or an error.
 */
function ProvePanel({
  state,
  running,
  hardToProve,
  onProve,
}: {
  state?: ProveState;
  running: boolean;
  hardToProve: boolean;
  onProve: () => void;
}) {
  const result = state?.result;
  const busy = Boolean(state?.stage) && !result;

  return (
    <div className="border-border/60 border-t pt-3">
      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" variant="outline" disabled={running || busy} onClick={onProve}>
          {busy ? <Loader2 className="size-3.5 animate-spin" /> : <ShieldCheck className="size-3.5" />}
          Prove &amp; propose fix
        </Button>
        {busy && state?.stage && (
          <span className="text-muted-foreground font-mono text-[11px]">
            {STAGE_LABEL[state.stage] ?? state.stage}
          </span>
        )}
        {!state && hardToProve && (
          <span className="text-muted-foreground text-[11px]">
            Often not reproducible as a deterministic test.
          </span>
        )}
      </div>

      {state && state.proofLines.length > 0 && (
        <div className="mt-2 space-y-1">
          {state.proofLines.map((line, i) => (
            <p key={i} className="text-muted-foreground font-mono text-[11px]">
              {line}
            </p>
          ))}
        </div>
      )}

      {result?.status === "draft-pr" && (
        <div className="border-ok/30 bg-ok/[0.06] mt-2 rounded-lg border p-3">
          <p className="text-ok flex items-center gap-2 text-[13px] font-medium">
            <CircleCheck className="size-4" /> Proven red → green - draft PR opened
          </p>
          {state?.review && (
            <p className="text-muted-foreground mt-1 text-xs leading-relaxed">
              Reviewer: {state.review.verdict} ({state.review.confidence}%) - {state.review.summary}
            </p>
          )}
          {result.pullRequestUrl && (
            <a
              href={result.pullRequestUrl}
              target="_blank"
              rel="noreferrer"
              className="text-signal mt-2 inline-flex items-center gap-1.5 text-xs font-medium hover:underline"
            >
              <GitPullRequest className="size-3.5" /> Review the draft pull request
            </a>
          )}
        </div>
      )}

      {result?.status === "unproven" && (
        <div className="border-border bg-background/60 mt-2 rounded-lg border p-3">
          <p className="flex items-center gap-2 text-[13px] font-medium">
            <ShieldQuestion className="text-warn size-4" /> Unproven - needs a human
          </p>
          <p className="text-muted-foreground mt-1 text-xs leading-relaxed">
            Atlas could not reproduce this as a failing test, so it will not open a pull request.
            The finding still stands for manual review.
          </p>
        </div>
      )}

      {result?.status === "rejected-by-reviewer" && (
        <div className="border-warn/30 bg-warn/[0.06] mt-2 rounded-lg border p-3">
          <p className="text-warn flex items-center gap-2 text-[13px] font-medium">
            <ShieldQuestion className="size-4" /> Reviewer blocked it - needs a human
          </p>
          {state?.review && (
            <p className="text-muted-foreground mt-1 text-xs leading-relaxed">{state.review.summary}</p>
          )}
        </div>
      )}

      {result?.status === "error" && (
        <p className="text-fail mt-2 text-xs">{result.error ?? "The run failed."}</p>
      )}
    </div>
  );
}
