"use client";

import { useEffect, useState } from "react";
import { RotateCcw, ScanSearch, ShieldAlert, TriangleAlert } from "lucide-react";
import type { AtlasEvent } from "@/lib/events";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Eyebrow } from "@/components/ui/eyebrow";
import { cn } from "@/lib/utils";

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

/**
 * Release Commander — find production fragility before it fires.
 *
 * ProofPatch waits for a failure. This looks for the failure that has not
 * happened yet, and says what it will look like when it does.
 */
export function RepoAnalysis({
  repositories,
}: {
  repositories: { fullName: string; archived: boolean }[];
}) {
  const usable = repositories.filter((r) => !r.archived);
  const [repo, setRepo] = useState(usable[0]?.fullName ?? "");
  const [runId, setRunId] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [steps, setSteps] = useState<string[]>([]);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(0);

  useEffect(() => setRunId(crypto.randomUUID().replaceAll("-", "")), []);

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
  }, [runId]);

  async function start() {
    if (!runId || !repo) return;
    setRunning(true);
    setSteps([]);
    setAnalysis(null);
    setError(null);
    const res = await fetch(`/api/repo/analyze?run=${encodeURIComponent(runId)}`, {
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
        where it is likely to break first — with the code quoted, the failure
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

          <div className="mt-4 space-y-2">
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
                    <span className="line-through">{item.observation}</span> — {item.why}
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
