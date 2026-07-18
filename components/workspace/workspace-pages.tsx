import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  BrainCircuit,
  CheckCircle2,
  Clock3,
  Code2,
  Database,
  GitBranch,
  KeyRound,
  Radio,
  ServerCog,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import type { WorkspaceData } from "@/lib/workspace";
import { cn } from "@/lib/utils";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { ConnectRepositoryForm, WorkspaceSettingsForm } from "@/components/workspace/workspace-forms";

function formatRelative(timestamp: number) {
  const minutes = Math.max(1, Math.round((Date.now() - timestamp) / 60_000));
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  return `${hours}h ago`;
}

export function DeploymentsPage({ data }: { data: WorkspaceData }) {
  const highRisk = data.deployments.filter((deployment) => deployment.risk >= 60).length;
  return (
    <WorkspaceShell data={data} active="deployments" eyebrow="deployments" title="Release supervision" description="Every release carries its risk context, commit evidence, and a direct path into the live control room.">
      <section className="mt-8 grid gap-3 sm:grid-cols-3">
        <Stat label="Tracked releases" value={String(data.deployments.length)} tone="text-white" />
        <Stat label="High-risk" value={String(highRisk)} tone="text-warn" />
        <Stat label="Approval policy" value="Locked" tone="text-primary" />
      </section>
      <section className="mt-5 overflow-hidden rounded-2xl border border-white/10 bg-[#101414]">
        <div className="grid grid-cols-[1fr_auto] items-center border-b border-white/8 px-5 py-4"><div><p className="font-mono text-[9px] tracking-wider text-white/30 uppercase">Release ledger</p><h2 className="font-display mt-1 text-lg font-semibold">Deployment history</h2></div><Activity className="size-4 text-primary" /></div>
        {data.deployments.map((deployment) => (
          <div key={deployment.id} className="grid gap-4 border-b border-white/7 px-5 py-5 last:border-0 md:grid-cols-[1fr_120px_120px_130px] md:items-center">
            <div><div className="flex items-center gap-2"><span className={cn("size-1.5 rounded-full", deployment.status === "healthy" ? "bg-ok" : "bg-warn")} /><p className="text-sm font-medium text-white/80">checkout-service {deployment.version}</p></div><p className="mt-2 font-mono text-[9px] text-white/28">commit {deployment.commitSha} · {formatRelative(deployment.createdAt)}</p></div>
            <div><p className="font-mono text-[8px] text-white/25 uppercase">Status</p><p className="mt-1 text-xs capitalize text-white/60">{deployment.status}</p></div>
            <div><p className="font-mono text-[8px] text-white/25 uppercase">Risk score</p><p className={cn("mt-1 text-xs font-semibold", deployment.risk >= 60 ? "text-warn" : "text-ok")}>{deployment.risk}/100</p></div>
            <Link href="/app/control-room" className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs text-white/60 transition-colors hover:bg-white/[0.07] hover:text-white">Supervise <ArrowUpRight className="size-3.5" /></Link>
          </div>
        ))}
      </section>
    </WorkspaceShell>
  );
}

export function IncidentsPage({ data }: { data: WorkspaceData }) {
  return (
    <WorkspaceShell data={data} active="incidents" eyebrow="incidents" title="Incident intelligence" description="Evidence, causal findings, and remediation state stay connected to the release that produced them.">
      <section className="mt-8 grid gap-4">
        {data.incidents.map((incident) => (
          <article key={incident.id} className="overflow-hidden rounded-2xl border border-fail/15 bg-[#101414]">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/8 bg-fail/[0.025] px-6 py-5">
              <div><div className="flex items-center gap-2"><TriangleAlert className="size-4 text-fail" /><span className="font-mono text-[9px] tracking-wider text-fail/80">{incident.severity} · {incident.id.split(":").pop()}</span></div><h2 className="font-display mt-3 text-xl font-semibold">{incident.title}</h2><p className="mt-2 text-xs text-white/35">Opened {formatRelative(incident.createdAt)} · synthetic checkout-service scenario</p></div>
              <span className="rounded-full border border-warn/20 bg-warn/5 px-3 py-1 font-mono text-[9px] capitalize text-warn/80">{incident.status}</span>
            </div>
            <div className="grid gap-6 p-6 lg:grid-cols-[1fr_0.55fr]">
              <div><p className="font-mono text-[9px] tracking-wider text-white/25 uppercase">Evidence-linked cause</p><p className="mt-3 max-w-2xl text-sm leading-6 text-white/65">{incident.rootCause}.</p><div className="mt-5 flex flex-wrap gap-2">{["metrics:p95", "flag:cache_v2", "migration:namespace", "commit:8d41c2a"].map((evidence) => <span key={evidence} className="rounded-md border border-white/8 bg-black/15 px-2.5 py-1 font-mono text-[9px] text-white/35">{evidence}</span>)}</div></div>
              <div className="rounded-xl border border-primary/12 bg-primary/[0.025] p-4"><ShieldCheck className="size-4 text-primary" /><p className="mt-3 text-xs font-medium text-white/70">Proof gate required</p><p className="mt-2 text-[11px] leading-5 text-white/35">Recovery remains locked until the regression fails before and passes after the candidate patch.</p><Link href="/app/control-room" className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground"><Radio className="size-3.5" /> Investigate now</Link></div>
            </div>
          </article>
        ))}
      </section>
    </WorkspaceShell>
  );
}

export function RepositoriesPage({ data }: { data: WorkspaceData }) {
  return (
    <WorkspaceShell data={data} active="repositories" eyebrow="repositories" title="Repository connections" description="Define the controlled source systems Atlas can observe. Arbitrary code execution remains disabled in the public MVP.">
      <section className="mt-8 grid gap-4 xl:grid-cols-[1fr_0.72fr]">
        <div className="space-y-3">
          {data.projects.map((project, index) => (
            <article key={project.id} className="rounded-2xl border border-white/10 bg-[#101414] p-5">
              <div className="flex flex-wrap items-start justify-between gap-4"><div className="flex gap-3"><span className="grid size-10 place-items-center rounded-xl bg-white/[0.045] text-primary"><GitBranch className="size-4" /></span><div><h2 className="text-sm font-semibold text-white/80">{project.name}</h2><p className="mt-1 max-w-xl truncate text-xs text-white/30">{project.repository_url || "Repository URL not configured"}</p></div></div><span className="rounded-full border border-white/8 px-2.5 py-1 font-mono text-[8px] text-white/30">{index === 0 ? "PRIMARY" : "CONNECTED"}</span></div>
              <div className="mt-5 grid gap-3 sm:grid-cols-3"><MiniStatus icon={CheckCircle2} label="Access" value="Read-only" /><MiniStatus icon={Code2} label="Branch" value="main" /><MiniStatus icon={ShieldCheck} label="Patch scope" value="Approval-locked" /></div>
            </article>
          ))}
          {data.projects.length === 0 && <div className="rounded-2xl border border-dashed border-white/10 p-10 text-center"><GitBranch className="mx-auto size-5 text-white/20" /><p className="mt-3 text-sm text-white/40">No repositories connected</p></div>}
        </div>
        <ConnectRepositoryForm />
      </section>
    </WorkspaceShell>
  );
}

export function MemoryPage({ data }: { data: WorkspaceData }) {
  return (
    <WorkspaceShell data={data} active="memory" eyebrow="engineering memory" title="What Atlas remembers" description="Recovered incidents become compact, evidence-linked patterns that can be retrieved before the next similar release.">
      <section className="mt-8 grid gap-4 lg:grid-cols-[1fr_0.42fr]">
        <div className="space-y-4">
          {data.memories.map((memory) => (
            <article key={memory.id} className="rounded-2xl border border-primary/12 bg-[#101414] p-6">
              <div className="flex items-start justify-between gap-4"><span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><BrainCircuit className="size-5" /></span><span className="font-mono text-[9px] text-white/25">{formatRelative(memory.createdAt)}</span></div>
              <h2 className="font-display mt-5 text-xl font-semibold">{memory.title}</h2><p className="mt-3 max-w-3xl text-sm leading-6 text-white/48">{memory.summary}</p>
              <div className="mt-6 flex flex-wrap gap-3"><span className="rounded-lg border border-white/8 px-3 py-2 text-xs text-white/45"><b className="text-white/75">{memory.confidence}%</b> confidence</span><span className="rounded-lg border border-white/8 px-3 py-2 text-xs text-white/45"><b className="text-white/75">{memory.evidenceCount}</b> evidence refs</span><span className="rounded-lg border border-white/8 px-3 py-2 text-xs text-white/45">checkout-service</span></div>
            </article>
          ))}
        </div>
        <aside className="rounded-2xl border border-white/10 bg-[#101414] p-6"><Database className="size-5 text-warn" /><h2 className="font-display mt-4 text-lg font-semibold">Retrieval policy</h2><div className="mt-5 space-y-4"><Policy label="Evidence threshold" value="≥ 3 refs" /><Policy label="Confidence floor" value="≥ 75%" /><Policy label="Current library" value={`${data.memories.length} pattern`} /><Policy label="Storage" value={data.provider} /></div><p className="mt-6 text-[11px] leading-5 text-white/30">Memories support investigation; they never authorize a deployment or patch.</p></aside>
      </section>
    </WorkspaceShell>
  );
}

export function SettingsPage({ data }: { data: WorkspaceData }) {
  return (
    <WorkspaceShell data={data} active="settings" eyebrow="settings" title="Workspace controls" description="Manage the identity and operating boundary shown throughout Atlas.">
      <section className="mt-8 grid gap-4 xl:grid-cols-[1fr_0.55fr]">
        <WorkspaceSettingsForm fullName={data.user.fullName} workspaceName={data.workspace.name} />
        <div className="rounded-2xl border border-white/10 bg-[#101414] p-6"><KeyRound className="size-5 text-primary" /><h2 className="font-display mt-4 text-lg font-semibold">Security posture</h2><div className="mt-6 space-y-4"><Policy label="Identity provider" value={data.provider === "local" ? "Local SQLite" : "Supabase Auth"} /><Policy label="Role" value={data.role} /><Policy label="Session" value="HttpOnly" /><Policy label="Actions" value="Approval-locked" /></div><div className="mt-6 rounded-xl border border-warn/15 bg-warn/[0.035] p-4"><div className="flex items-center gap-2 text-xs font-medium text-warn/80"><ServerCog className="size-3.5" /> Runtime boundary</div><p className="mt-2 text-[11px] leading-5 text-white/35">The local provider is for this single-process MVP. Hosted production upgrades identity to Supabase without changing these routes.</p></div></div>
      </section>
    </WorkspaceShell>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone: string }) { return <div className="rounded-2xl border border-white/10 bg-[#101414] p-5"><p className="font-mono text-[9px] text-white/25 uppercase">{label}</p><p className={cn("mt-3 text-2xl font-semibold", tone)}>{value}</p></div>; }
function MiniStatus({ icon: Icon, label, value }: { icon: typeof CheckCircle2; label: string; value: string }) { return <div className="rounded-lg border border-white/7 bg-black/15 p-3"><Icon className="size-3.5 text-primary/70" /><p className="mt-3 font-mono text-[8px] text-white/25 uppercase">{label}</p><p className="mt-1 text-[11px] text-white/55">{value}</p></div>; }
function Policy({ label, value }: { label: string; value: string }) { return <div className="flex items-center justify-between gap-3 border-b border-white/7 pb-3 text-xs last:border-0"><span className="text-white/35">{label}</span><span className="font-mono text-[9px] capitalize text-white/65">{value}</span></div>; }
