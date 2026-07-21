"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Boxes,
  BrainCircuit,
  GitFork,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import type { AtlasEvent, AtlasVoice, FlightEvent, RuntimeStatus } from "@/lib/events";
import { initialFlight, timelineNodes } from "@/lib/events";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Eyebrow, Dot } from "@/components/ui/eyebrow";
import { cn } from "@/lib/utils";
import { ContextBanner } from "@/components/workspace/context-banner";
import { Term } from "@/components/ui/term";

type Health = "READY" | "DEPLOYING" | "DEGRADED" | "RECOVERED";
type Tone = "signal" | "warn" | "fail" | "ok";
type EvidenceView = { id: string; source: string; classification: "observed" | "inferred" | "uncertain"; label: string; locator: string };
type CausalNodeView = { label: string; finding: string; classification: EvidenceView["classification"]; evidenceRefs: EvidenceView[] };
type RootCauseView = { title: string; statement: string; confidence: number; evidenceRefs: EvidenceView[] };
type PatchView = { summary: string; diff: string; files: string[]; source: "codex" | "gemini" | "replay" };
type RuntimeView = {
  mode: "replay" | "live" | "hybrid" | "record";
  activeMode: "replay" | "live";
  provider: "fixture" | "gpt-5.6" | "codex" | "gemini-3.1-pro-preview";
  message: string;
};

/**
 * These were <button>s with no onClick and no href — four nav items that
 * looked live (the first even carried an active-state highlight) and did
 * nothing when clicked. They now carry their real destinations.
 *
 * The routes require an account, so in the public sandbox they render as
 * inert labels rather than links that would bounce a judge to a login screen.
 */
const NAV = [
  { name: "Deployments", icon: Boxes, href: "/app/deployments" },
  { name: "Incidents", icon: TriangleAlert, href: "/app/incidents" },
  { name: "Repositories", icon: Activity, href: "/app/repositories" },
  { name: "Engineering Memory", icon: BrainCircuit, href: "/app/memory" },
] as const;

export function ControlRoom({ workspaceMode = false, identityLabel = "Guest operator" }: { workspaceMode?: boolean; identityLabel?: string }) {
  const [runId, setRunId] = useState<string | null>(null);
  const [health, setHealth] = useState<Health>("READY");
  const [flight, setFlight] = useState<FlightEvent[]>(initialFlight);
  const [steps, setSteps] = useState<string[]>([]);
  const [rootCause, setRootCause] = useState<RootCauseView | null>(null);
  const [recalledMemory, setRecalledMemory] = useState<string | null>(null);
  const [causalNodes, setCausalNodes] = useState<CausalNodeView[]>(timelineNodes.map((label) => ({ label, finding: "Replay evidence will resolve after investigation.", classification: "uncertain", evidenceRefs: [] })));
  const [selectedEvidence, setSelectedEvidence] = useState<EvidenceView | null>(null);
  const [timeShift, setTimeShift] = useState(false);
  const [patch, setPatch] = useState<PatchView | null>(null);
  const [patchSteps, setPatchSteps] = useState<string[]>([]);
  const [approvalReady, setApprovalReady] = useState(false);
  const [verification, setVerification] = useState<"idle" | "running" | "passed" | "failed">("idle");
  const [recovered, setRecovered] = useState(false);
  const [terminal, setTerminal] = useState<string[]>([]);
  const [postmortem, setPostmortem] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [lastAction, setLastAction] = useState<{ path: string; key: string; body?: Record<string, unknown> } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [voice, setVoice] = useState<AtlasVoice>({
    tone: "calm",
    message: "I’m awake. My senses are online and my hands are approval-locked.",
  });
  const [runtime, setRuntime] = useState<RuntimeView>({
    mode: "replay",
    activeMode: "replay",
    provider: "fixture",
    message: "Deterministic judge-safe replay",
  });

  useEffect(() => {
    const existing = window.sessionStorage.getItem("atlas-run-id");
    const id = existing ?? crypto.randomUUID().replaceAll("-", "");
    window.sessionStorage.setItem("atlas-run-id", id);
    setRunId(id);
  }, []);

  useEffect(() => {
    void fetch("/api/runtime", { cache: "no-store" })
      .then((response) => response.json())
      .then((configuration: { mode: RuntimeView["mode"] }) => {
        setRuntime((current) => ({ ...current, mode: configuration.mode }));
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!runId) return;
    const stream = new EventSource(`/api/stream?run=${encodeURIComponent(runId)}`);
    stream.onmessage = (message) => {
      const event = JSON.parse(message.data) as AtlasEvent;
      switch (event.type) {
        case "deploy.status":
          setHealth((h) => (h === "READY" ? "DEPLOYING" : h));
          break;
        case "flight.event":
          setFlight((old) => [...old, event.payload as unknown as FlightEvent]);
          break;
        case "metrics.tick":
        case "incident.detected":
          setHealth("DEGRADED");
          setBusy(null);
          break;
        case "atlas.voice":
          setVoice(event.payload as unknown as AtlasVoice);
          break;
        case "agent.step":
          setSteps((old) => [...old, String(event.payload.text)]);
          break;
        case "timeline.updated":
          {
            const result = event.payload as {
              title?: string;
              rootCause?: { statement?: string; confidence?: number; evidenceRefs?: EvidenceView[] };
              timeline?: CausalNodeView[];
            };
            setRootCause({
              title: result.title ?? "Evidence-linked root cause",
              statement: result.rootCause?.statement ?? "Atlas connected the deployment change to the production anomaly.",
              confidence: result.rootCause?.confidence ?? 0,
              evidenceRefs: result.rootCause?.evidenceRefs ?? [],
            });
            if (result.timeline?.length) setCausalNodes(result.timeline);
          }
          setBusy(null);
          break;
        case "memory.recalled":
          setRecalledMemory(String(event.payload.content || "A matching prior incident was retrieved."));
          break;
        case "counterfactual.result":
          setTimeShift(true);
          setBusy(null);
          break;
        case "runtime.status":
          {
            const status = event.payload as unknown as RuntimeStatus;
            setRuntime({ mode: status.requestedMode, activeMode: status.activeMode, provider: status.provider, message: status.message });
          }
          break;
        case "codex.progress":
          setPatchSteps((old) => [...old, String(event.payload.text)]);
          break;
        case "codex.file_change":
          setPatchSteps((old) => [...old, `Changed ${String(event.payload.path)}`]);
          break;
        case "patch.candidate":
          setPatch(event.payload as unknown as PatchView);
          setVerification("running");
          break;
        case "patch.ready":
          setPatch(event.payload as unknown as PatchView);
          setApprovalReady(true);
          break;
        case "verify.output":
          setTerminal((old) => [...old, String(event.payload.line)]);
          break;
        case "verify.result":
          setVerification(event.payload.passed === true ? "passed" : "failed");
          setBusy(null);
          break;
        case "scenario.recovered":
          setRecovered(true);
          setHealth("RECOVERED");
          setBusy(null);
          break;
        case "postmortem.ready":
          setPostmortem(true);
          // The run is complete, so hand it to the workspace. Only the run ID
          // travels — the server rereads this run's own event log to decide
          // what to store, so nothing here can author an incident record.
          //
          // Sandbox runs are not recorded: /demo has no account to attribute
          // them to, and a synthetic incident must never land in a real
          // workspace's history.
          if (workspaceMode && runId) {
            void fetch(`/api/workspace/record?run=${encodeURIComponent(runId)}`, {
              method: "POST",
            }).catch(() => {
              // A workspace that cannot record is degraded, not broken. The
              // operator's run still happened; failing loudly here would
              // suggest otherwise.
            });
          }
          break;
      }
    };
    return () => stream.close();
  }, [runId, workspaceMode]);

  const metrics = useMemo(() => {
    if (health === "DEGRADED") {
      return [
        {
          label: "Request latency",
          value: "842",
          unit: "ms",
          note: "+318% from baseline",
          tone: "fail" as Tone,
        },
        {
          label: "Checkout errors",
          value: "7.8",
          unit: "%",
          note: "threshold breached",
          tone: "fail" as Tone,
        },
      ];
    }
    return [
      {
        label: "Request latency",
        value: recovered ? "198" : "240",
        unit: "ms",
        note: "within SLO",
        tone: "ok" as Tone,
      },
      {
        label: "Checkout errors",
        value: recovered ? "0.4" : "0.2",
        unit: "%",
        note: "within SLO",
        tone: "ok" as Tone,
      },
    ];
  }, [health, recovered]);

  async function act(path: string, key: string, body?: Record<string, unknown>) {
    if (!runId) return;
    setBusy(key);
    setActionError(null);
    // Remembered so a failed step can be retried rather than stranding the run.
    setLastAction({ path, key, body });
    try {
      const response = await fetch(`${path}?run=${encodeURIComponent(runId)}`, {
        method: "POST",
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!response.ok) {
        const detail = (await response.json().catch(() => ({}))) as { error?: string };
        setBusy(null);
        setActionError(detail.error ?? `That step did not complete (HTTP ${response.status}).`);
        setVoice({
          tone: "pain",
          message: detail.error ?? "That action stayed locked because its safety precondition was not satisfied.",
        });
      }
    } catch {
      setBusy(null);
      setActionError("Could not reach Atlas. The run is still intact - retry when you are ready.");
    }
  }

  function retry() {
    if (lastAction) void act(lastAction.path, lastAction.key, lastAction.body);
  }

  async function reset() {
    if (!runId) return;
    await fetch(`/api/demo/reset?run=${encodeURIComponent(runId)}`, { method: "POST" });
    window.location.reload();
  }

  const heroTone =
    health === "DEGRADED"
      ? "border-fail/40 bg-gradient-to-br from-fail/12 to-card"
      : health === "RECOVERED"
        ? "border-ok/40 bg-gradient-to-br from-ok/12 to-card"
        : "border-signal/30 bg-gradient-to-br from-signal/10 to-card";

  const healthTone: Tone =
    health === "DEGRADED" ? "fail" : health === "RECOVERED" ? "ok" : "signal";

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside className="border-border/60 bg-card/40 hidden w-[220px] shrink-0 flex-col border-r backdrop-blur-sm lg:flex">
        <div className="border-border/60 flex h-14 items-center border-b px-4">
          <Link href={workspaceMode ? "/app" : "/"} className="flex items-baseline gap-1.5 tracking-tight">
            <span className="text-signal text-lg leading-none">✦</span>
            <span className="font-display text-[15px] font-semibold">atlas</span>
            <span className="text-muted-foreground/60 font-mono text-[10px]">/ 0.1</span>
          </Link>
        </div>
        <nav className="flex-1 space-y-0.5 p-2">
        <Eyebrow className="px-3 pt-2 pb-2">Control room</Eyebrow>
        {NAV.map((item) => {
          // The incident badge counts the run happening on this screen. In the
          // sandbox that run is synthetic, and the item is not clickable, so
          // the badge must not imply a real incident waiting elsewhere.
          const badge = item.name === "Incidents" && health === "DEGRADED" && workspaceMode;
          const body = (
            <>
              <item.icon className="size-4" />
              {item.name}
              {badge && <span className="text-fail ml-auto font-mono text-[10px]">1</span>}
            </>
          );
          return workspaceMode ? (
            <Link
              key={item.name}
              href={item.href}
              className="text-muted-foreground hover:bg-accent/50 hover:text-foreground mb-0.5 flex items-center gap-3 rounded-md px-2.5 py-2 text-[13px] transition-colors"
            >
              {body}
            </Link>
          ) : (
            <span
              key={item.name}
              aria-disabled
              title="Available in a workspace"
              className="text-muted-foreground/45 mb-0.5 flex cursor-default items-center gap-3 rounded-md px-2.5 py-2 text-[13px]"
            >
              {body}
            </span>
          );
        })}
        </nav>
        <div className="border-border/60 space-y-3 border-t p-3">
          <div className="border-warn/25 bg-warn/[0.06] flex items-center gap-2 rounded-md border px-2.5 py-2">
            <Dot tone="warn" />
            <span className="text-warn font-mono text-[10px] tracking-wider">
              {workspaceMode ? "WORKSPACE" : "DEMO MODE"}
            </span>
            <span className="text-warn/60 ml-auto font-mono text-[10px]">SAFE</span>
          </div>
          <div className="border-border/60 flex items-center gap-2.5 border-t pt-3">
            <div className="bg-warn text-background grid size-7 place-items-center rounded-full font-mono text-[10px] font-bold">
              YOU
            </div>
            <div className="leading-tight">
              <p className="max-w-[125px] truncate text-[12px] font-medium">{identityLabel}</p>
              <p className="text-muted-foreground font-mono text-[9px]">{runId ? runId.slice(0, 8) : "········"}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main */}
      <main className="grain mx-auto w-full max-w-[1400px] flex-1 px-5 py-6 sm:px-8">
        <JourneyStrip
          current={
            postmortem ? 6
            : recovered ? 5
            : approvalReady || patch ? 4
            : timeShift ? 3
            : rootCause ? 2
            : health === "DEGRADED" ? 1
            : 0
          }
        />
        {actionError && (
          <div className="border-fail/30 bg-fail/[0.06] mb-4 flex flex-wrap items-start gap-3 rounded-lg border p-4">
            <TriangleAlert className="text-fail mt-0.5 size-4 shrink-0" />
            <p className="min-w-64 flex-1 text-[13px] leading-relaxed">{actionError}</p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={retry}>
                <RotateCcw className="size-3.5" /> Retry this step
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setActionError(null)}>Dismiss</Button>
            </div>
          </div>
        )}
        <ContextBanner
          surface={workspaceMode ? "workspace" : "sandbox"}
          identityLabel={workspaceMode ? identityLabel : undefined}
        />
        <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <Eyebrow>Project / checkout-service</Eyebrow>
            <h1 className="font-display mt-1.5 text-2xl font-semibold tracking-tight">
              Deployment control room
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-signal flex items-center gap-2 font-mono text-[10px] tracking-wider">
              <Dot tone={runtime.activeMode === "live" ? "ok" : "signal"} />
              {runtime.activeMode === "live" ? `LIVE ${runtime.provider.toUpperCase()}` : "VERIFIED REPLAY"}
            </span>
            <Button variant="outline" size="sm" onClick={reset}>
              <RotateCcw /> Reset demo
            </Button>
          </div>
        </header>

        {/* Hero */}
        <Card
          className={cn("animate-rise mb-3 flex flex-wrap items-center gap-6 p-6", heroTone)}
        >
          <div className="min-w-64 flex-1">
            <Eyebrow className="text-signal">Active release</Eyebrow>
            <h2 className="font-display mt-2 text-xl font-semibold tracking-tight">
              v2.8.0 <span className="text-muted-foreground">·</span> Checkout cache
              migration
            </h2>
            <p className="text-muted-foreground mt-1.5 text-[13px]">
              {health === "READY"
                ? "One staged release is ready for Atlas supervision."
                : health === "RECOVERED"
                  ? "The approved fix is live. The incident is resolved."
                  : "Atlas is preserving evidence while the release unfolds."}
            </p>
          </div>
          <div className="w-48">
            <Eyebrow>Release health</Eyebrow>
            <p
              className={cn(
                "mt-2 font-mono text-[13px] tracking-wider",
                healthTone === "fail" && "text-fail",
                healthTone === "ok" && "text-ok",
                healthTone === "signal" && "text-signal"
              )}
            >
              {health}
            </p>
            <div className="bg-secondary mt-2 h-1 overflow-hidden rounded-full">
              <div
                className={cn(
                  "h-full transition-all duration-700",
                  healthTone === "fail" && "bg-fail w-[32%]",
                  healthTone === "ok" && "bg-ok w-full",
                  healthTone === "signal" && "bg-signal w-4/5"
                )}
              />
            </div>
          </div>
          <Button
            size="lg"
            disabled={health !== "READY" || busy === "deploy"}
            onClick={() => act("/api/deploy", "deploy")}
          >
            {health === "READY"
              ? busy === "deploy"
                ? "Deploying…"
                : "Deploy release"
              : health === "DEPLOYING"
                ? "Deploying…"
                : health === "DEGRADED"
                  ? "Incident active"
                  : "Recovered ✓"}
            {health === "READY" && !busy && <ArrowRight />}
          </Button>
        </Card>

        <p className="text-warn/80 mb-5 font-mono text-[10px] tracking-wider">
          SYNTHETIC TARGET · {runtime.message.toUpperCase()} · AI MODE: {runtime.mode.toUpperCase()}
        </p>

        <div className="mb-5 grid gap-3 xl:grid-cols-[1.15fr_0.85fr]">
          <Card
            className={cn(
              "animate-rise flex items-start gap-4 p-4",
              voice.tone === "pain" && "border-fail/40 bg-fail/[0.06]",
              voice.tone === "recovered" && "border-ok/40 bg-ok/[0.06]",
              voice.tone === "request" && "border-warn/40 bg-warn/[0.06]"
            )}
          >
            <div className="bg-signal/10 text-signal grid size-9 shrink-0 place-items-center rounded-full">
              <Sparkles className="size-4" />
            </div>
            <div>
              <Eyebrow>Atlas voice / evidence-grounded</Eyebrow>
              <p className="mt-2 text-[13px] leading-relaxed">“{voice.message}”</p>
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center justify-between gap-3">
              <Eyebrow>System body</Eyebrow>
              <span className="text-muted-foreground font-mono text-[9px]">ISOLATED RUN</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 font-mono text-[10px] sm:grid-cols-3 xl:grid-cols-2">
              <BodyPart label="Senses" state={health === "DEGRADED" ? "pain detected" : "online"} tone={health === "DEGRADED" ? "fail" : "ok"} />
              <BodyPart label="Nervous system" state="streaming" tone="signal" />
              <BodyPart label="Brain" state={busy ? "active" : "watching"} tone={busy ? "warn" : "signal"} />
              <BodyPart label="Memory" state="recording" tone="signal" />
              <BodyPart label="Immune system" state={verification === "passed" ? "proof ready" : verification === "failed" ? "candidate rejected" : "standby"} tone={verification === "passed" ? "ok" : verification === "failed" ? "fail" : "signal"} />
              <BodyPart label="Hands" state="approval locked" tone="warn" />
            </div>
          </Card>
        </div>

        {/* Signals */}
        <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Signal
            label="Deployment"
            value={health === "READY" ? "Ready" : health === "RECOVERED" ? "Recovered" : "Degraded"}
            unit=""
            note={
              health === "READY"
                ? "awaiting operator"
                : health === "RECOVERED"
                  ? "patched redeploy"
                  : "cache_v2 enabled"
            }
            tone={health === "DEGRADED" ? "warn" : "signal"}
          />
          {metrics.map((m) => (
            <Signal key={m.label} {...m} />
          ))}
          <Signal
            label="Atlas confidence"
            value={rootCause?.confidence ? String(rootCause.confidence) : "-"}
            unit={rootCause?.confidence ? "%" : ""}
            note={rootCause ? "evidence linked" : "awaiting investigation"}
            tone="signal"
          />
        </div>

        {/* Flight recorder + investigator */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel eyebrow="Flight recorder" title="Incident timeline">
            <div>
              {flight.map((event, index) => (
                <div
                  key={`${event.title}-${index}`}
                  className="animate-rise grid grid-cols-[20px_1fr]"
                >
                  <div className="flex flex-col items-center pt-1.5">
                    <Dot tone={toneOf(event.tone)} />
                    {index < flight.length - 1 && (
                      <div className="bg-border mt-1 w-px flex-1" />
                    )}
                  </div>
                  <div className="pb-5 pl-3">
                    <p className="text-[13px] font-medium">{event.title}</p>
                    <p className="text-muted-foreground mt-1 font-mono text-[10px]">
                      {event.detail}
                    </p>
                    <Badge tone={toneOf(event.tone)} className="mt-2">
                      {event.tag}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel
            eyebrow="Production investigator"
            title={rootCause ? "Atlas has a theory" : "Awaiting evidence"}
            badge={rootCause?.confidence ? `${rootCause.confidence}% confidence` : undefined}
          >
            {!rootCause ? (
              <>
                <div className="border-border text-muted-foreground rounded-lg border border-dashed px-5 py-8 text-center text-[13px] leading-relaxed">
                  {health === "DEGRADED"
                    ? "The alert has enough evidence to begin."
                    : "Deploy a release to start a supervised investigation."}
                </div>
                {health === "DEGRADED" && (
                  <Button
                    className="mt-4 w-full"
                    disabled={busy === "investigate"}
                    onClick={() => act("/api/investigate", "investigate")}
                  >
                    {busy === "investigate" ? "Investigating…" : "Investigate incident"}
                    {busy !== "investigate" && <ArrowRight />}
                  </Button>
                )}
                {steps.length > 0 && <Checklist steps={steps} />}
              </>
            ) : (
              <>
                <div className="border-warn/30 bg-warn/[0.06] flex gap-3 rounded-lg border p-4">
                  <Sparkles className="text-warn mt-0.5 size-4 shrink-0" />
                  <div>
                    <p className="text-[13px] font-semibold">{rootCause.title}</p>
                    <p className="text-muted-foreground mt-1.5 text-xs leading-relaxed">
                      {rootCause.statement}
                    </p>
                  </div>
                </div>
                <Checklist steps={steps} />
                {recalledMemory && (
                  <div className="border-signal/25 bg-signal/[0.05] mt-4 rounded-lg border p-4">
                    <div className="flex items-center gap-2">
                      <BrainCircuit className="text-signal size-4" />
                      <Eyebrow>Engineering Memory recalled</Eyebrow>
                    </div>
                    <p className="text-muted-foreground mt-2 text-xs leading-relaxed">{recalledMemory}</p>
                  </div>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    disabled={busy === "cf" || timeShift}
                    onClick={() => act("/api/counterfactual", "cf")}
                  >
                    <GitFork /> {timeShift ? "Timeline ready" : busy === "cf" ? "Branching…" : "Ask TimeShift"}
                  </Button>
                  <Button
                    disabled={busy === "patch" || Boolean(patch)}
                    onClick={() => act("/api/patch", "patch")}
                  >
                    <ShieldCheck />
                    {patch ? "Proof ready" : busy === "patch" ? "Generating…" : "Generate ProofPatch"}
                  </Button>
                </div>
              </>
            )}
          </Panel>
        </div>

        {/* Causal timeline */}
        {rootCause && (
          <Panel
            className="mt-4"
            eyebrow="Causal timeline"
            title="An evidence-backed path to failure"
            badge="Observed + inferred"
          >
            <div className="flex flex-wrap items-center gap-2">
              {causalNodes.map((node, index) => (
                <div key={node.label} className="animate-draw flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedEvidence(node.evidenceRefs[0] ?? null)}
                    className="border-signal/30 bg-signal/[0.07] hover:border-signal/70 rounded-md border px-3 py-1.5 text-left text-xs transition-colors"
                    aria-label={`Open evidence for ${node.label}`}
                  >
                    <span className="text-signal mr-2 font-mono text-[10px]">
                      {index + 1}
                    </span>
                    {node.label}
                    <span className="text-muted-foreground ml-2 font-mono text-[9px] uppercase">{node.classification}</span>
                  </button>
                  {index < causalNodes.length - 1 && (
                    <ArrowRight className="text-muted-foreground/50 size-3.5" />
                  )}
                </div>
              ))}
            </div>
            <p className="text-muted-foreground mt-4 font-mono text-[10px] leading-relaxed">
              Select a node to inspect the exact synthetic commit, deploy event, flag event, metric window, or log reference.
            </p>
            {selectedEvidence && (
              <div className="border-signal/30 bg-background/70 mt-4 rounded-lg border p-4" role="region" aria-label="Evidence detail">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="signal">{selectedEvidence.classification}</Badge>
                  <span className="text-muted-foreground font-mono text-[10px] uppercase">{selectedEvidence.source}</span>
                </div>
                <p className="mt-2 text-[13px] font-medium">{selectedEvidence.label}</p>
                <code className="text-signal mt-2 block break-all font-mono text-[10px]">{selectedEvidence.locator}</code>
              </div>
            )}
          </Panel>
        )}

        {/* TimeShift */}
        {timeShift && (
          <Panel
            className="mt-4"
            eyebrow="TimeShift / counterfactual"
            title="What if cache_v2 was never enabled?"
            badge="Simulated timeline"
          >
            <div className="grid items-center gap-3 md:grid-cols-[1fr_auto_1fr]">
              <div className="border-fail/30 bg-fail/[0.06] animate-rise rounded-lg border p-4">
                <Eyebrow className="text-fail">Observed</Eyebrow>
                <p className="mt-2 text-[13px] leading-relaxed font-medium">
                  Flag on → cold cache → checkout failure
                </p>
                <p className="text-muted-foreground mt-2 font-mono text-[10px]">
                  7.8% error rate · 842 ms p95
                </p>
              </div>
              <ArrowRight className="text-muted-foreground/50 mx-auto size-4 rotate-90 md:rotate-0" />
              <div className="border-ok/35 bg-ok/[0.07] animate-rise rounded-lg border p-4">
                <Eyebrow className="text-ok">Alternate</Eyebrow>
                <p className="mt-2 text-[13px] leading-relaxed font-medium">
                  Flag off → legacy reader → release stays healthy
                </p>
                <p className="text-muted-foreground mt-2 font-mono text-[10px]">
                  0.4% error rate · 198 ms p95
                </p>
              </div>
            </div>
            <p className="text-muted-foreground mt-4 font-mono text-[10px] leading-relaxed">
              Modelled counterfactual from observed events - not a claim about unobserved
              production data. Incident prevented: 87% confidence.
            </p>
          </Panel>
        )}

        {/* ProofPatch */}
        {patch && (
          <Panel
            className="mt-4"
            eyebrow="ProofPatch"
            title="Scoped fix ready for review"
            badge="Human approval required"
          >
            <div className="grid gap-5 lg:grid-cols-[1.3fr_0.7fr]">
              <div>
                <p className="text-muted-foreground font-mono text-[10px]">
                  <span className="text-foreground font-semibold">{patch.files.length} file{patch.files.length === 1 ? "" : "s"}</span> · low
                  blast radius · {patch.source === "codex" ? "generated by Codex" : "deterministic replay candidate"}
                </p>
                <pre className="border-border bg-background/80 mt-3 overflow-auto rounded-lg border p-4 font-mono text-[11px] leading-relaxed">
                  <code>{patch.diff.split("\n").map((line, index) => (
                    <span key={`${index}-${line}`} className={cn("block px-1", line.startsWith("+") && !line.startsWith("+++") && "bg-ok/15 text-ok", line.startsWith("-") && !line.startsWith("---") && "bg-fail/15 text-fail")}>
                      {line || " "}
                    </span>
                  ))}</code>
                </pre>
                {patchSteps.length > 0 && <Checklist steps={patchSteps} />}
              </div>
              <div className="border-border bg-background/80 rounded-lg border p-4">
                <Eyebrow>Sandbox verification</Eyebrow>
                <div className="mt-3 space-y-1.5">
                  {terminal.length === 0 ? (
                    <p className="text-muted-foreground font-mono text-[10px]">
                      Starting isolated test run…
                    </p>
                  ) : (
                    terminal.map((line) => (
                      <p
                        key={line}
                        className={cn(
                          "animate-rise font-mono text-[10px] leading-relaxed",
                          line.startsWith("×") ? "text-fail" : "text-ok"
                        )}
                      >
                        {line}
                      </p>
                    ))
                  )}
                </div>
                {verification === "passed" && approvalReady ? (
                  <>
                    <p className="text-ok mt-3 font-mono text-[11px] font-semibold">
                      ✓ Real fixture red → green proof complete
                    </p>
                    <Button
                      className="mt-3 w-full"
                      disabled={busy === "recover"}
                      onClick={() => act("/api/recover", "recover", { plan: "patched_redeploy", apply: true })}
                    >
                      {busy === "recover" ? "Recovering…" : "Approve patched redeploy"}
                    </Button>
                  </>
                ) : verification === "failed" ? (
                  <p className="text-fail mt-3 font-mono text-[10px]">
                    Candidate rejected. Recovery remains locked.
                  </p>
                ) : (
                  <p className="text-muted-foreground mt-3 font-mono text-[10px]">
                    Proof gate runs automatically before approval.
                  </p>
                )}
              </div>
            </div>
          </Panel>
        )}

        {/* Postmortem */}
        {postmortem && (
          <Card className="border-ok/35 bg-ok/[0.06] animate-rise mt-4 flex flex-wrap items-center gap-4 p-5">
            <Badge tone="ok">Engineering memory ready</Badge>
            <p className="text-[13px] font-medium">
              Postmortem drafted: cache namespace rollout caused a cold-cache stampede.
            </p>
            <Button variant="outline" size="sm" className="ml-auto" onClick={() => void navigator.clipboard.writeText(`# INC-2026-0719 - Cache namespace rollout caused a cold-cache stampede\n\nSynthetic demo incident. cache_v2 enabled a cold namespace, synchronous database reads raised p95 latency to 842 ms and checkout errors to 7.8%. The incident-derived regression test failed before the scoped fallback and passed afterward. A human approved the patched redeploy; health recovered to 198 ms p95 and 0.4% errors.`)}>
              Copy as markdown
            </Button>
          </Card>
        )}

        <footer className="text-muted-foreground/60 mt-8 flex flex-col gap-2 pt-5 font-mono text-[10px] tracking-wider sm:flex-row">
          <span>ATLAS / SUPERVISED AUTONOMY</span>
          <span className="sm:ml-auto">EVIDENCE-FIRST · REVERSIBLE · REVIEWABLE</span>
        </footer>
      </main>
    </div>
  );
}

function toneOf(tone: string): Tone {
  if (tone === "cyan") return "signal";
  if (tone === "amber") return "warn";
  if (tone === "red") return "fail";
  return "ok";
}

function BodyPart({ label, state, tone }: { label: string; state: string; tone: Tone }) {
  return (
    <div className="flex items-center gap-2">
      <Dot tone={tone} />
      <span className="text-foreground/80">{label}</span>
      <span className="text-muted-foreground ml-auto">{state}</span>
    </div>
  );
}

function Signal({
  label,
  value,
  unit,
  note,
  tone,
}: {
  label: string;
  value: string;
  unit: string;
  note: string;
  tone: Tone;
}) {
  return (
    <Card className="p-4">
      <Eyebrow>{label}</Eyebrow>
      <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">
        {value}
        {unit && (
          <span className="text-muted-foreground ml-1 font-mono text-[11px] font-normal">
            {unit}
          </span>
        )}
      </p>
      <p
        className={cn(
          "mt-2 flex items-center gap-2 font-mono text-[10px]",
          tone === "fail" && "text-fail",
          tone === "ok" && "text-ok",
          tone === "warn" && "text-warn",
          tone === "signal" && "text-muted-foreground"
        )}
      >
        <Dot tone={tone} />
        {note}
      </p>
    </Card>
  );
}

function Checklist({ steps }: { steps: string[] }) {
  return (
    <div className="mt-4 space-y-2">
      {steps.map((step) => (
        <div key={step} className="animate-rise flex items-start gap-2.5 text-xs">
          <span className="text-signal font-mono">✓</span>
          <span className="text-muted-foreground">{step}</span>
        </div>
      ))}
    </div>
  );
}

function Panel({
  eyebrow,
  title,
  badge,
  children,
  className,
}: {
  eyebrow: string;
  title: string;
  badge?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("animate-rise p-5", className)}>
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <Eyebrow>{eyebrow}</Eyebrow>
          <h3 className="font-display mt-1.5 text-base font-semibold tracking-tight">{title}</h3>
        </div>
        {badge && <Badge tone="signal">{badge}</Badge>}
      </div>
      {children}
    </Card>
  );
}

/**
 * The seven stages, always visible.
 *
 * Progressive disclosure keeps each step uncluttered, but on its own it leaves
 * a first-time operator unable to see where they are or what is coming. This
 * is the map: completed, current, and not-yet-reached are all legible at a
 * glance, so the run reads as one process rather than a sequence of surprises.
 */
function JourneyStrip({ current }: { current: number }) {
  const stages = [
    { label: "Deploy", hint: "Ship the release" },
    { label: "Incident", hint: "Thresholds breach" },
    { label: "Investigate", hint: "Causal chain, evidence-linked" },
    { label: "TimeShift", hint: "What if we hadn't?" },
    { label: "ProofPatch", hint: "Fix proven red → green" },
    { label: "Recover", hint: "You approve the redeploy" },
    { label: "Postmortem", hint: "Written from the evidence" },
  ];
  return (
    <div className="border-border bg-card/40 mb-4 overflow-x-auto rounded-lg border px-4 py-3">
      <div className="flex min-w-max items-center gap-1">
        {stages.map((stage, i) => {
          const done = i < current;
          const active = i === current;
          return (
            <div key={stage.label} className="flex items-center gap-1">
              <div
                className={cn(
                  "rounded-md px-2.5 py-1.5 transition-colors",
                  active && "bg-signal/12 border-signal/35 border",
                  done && "opacity-60",
                )}
                title={stage.hint}
              >
                <p className={cn(
                  "font-mono text-[10px] tracking-wider",
                  active ? "text-signal" : done ? "text-ok" : "text-muted-foreground/50",
                )}>
                  {done ? "✓" : String(i + 1).padStart(2, "0")}
                </p>
                <p className={cn(
                  "mt-0.5 text-[12px] font-medium whitespace-nowrap",
                  !active && !done && "text-muted-foreground/50",
                )}>
                  <Term name={stage.label} />
                </p>
              </div>
              {i < stages.length - 1 && (
                <span className={cn("text-xs", done ? "text-ok/50" : "text-muted-foreground/25")}>→</span>
              )}
            </div>
          );
        })}
      </div>
      <p className="text-muted-foreground mt-2 text-[11px]">
        {stages[current]?.hint}
      </p>
    </div>
  );
}
