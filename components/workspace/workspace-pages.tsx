import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  BrainCircuit,
  CheckCircle2,
  Clock3,
  Code2,
  Database,
  ExternalLink,
  GitBranch,
  GitFork,
  KeyRound,
  LockKeyhole,
  Radio,
  RefreshCw,
  ServerCog,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import type { WorkspaceData } from "@/lib/workspace";
import { cn } from "@/lib/utils";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { WorkspaceSettingsForm } from "@/components/workspace/workspace-forms";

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

const githubMessages: Record<string, { tone: string; message: string }> = {
  connected: { tone: "border-ok/20 bg-ok/5 text-ok/80", message: "GitHub installation verified. Selected repositories are synchronized." },
  "not-configured": { tone: "border-warn/20 bg-warn/5 text-warn/80", message: "Create and configure the Atlas GitHub App before connecting an account." },
  "invalid-flow": { tone: "border-fail/20 bg-fail/5 text-fail/80", message: "The GitHub authorization expired or could not be verified. Start again." },
  "oauth-failed": { tone: "border-fail/20 bg-fail/5 text-fail/80", message: "GitHub authorization did not complete. No installation was attached." },
  "invalid-installation": { tone: "border-fail/20 bg-fail/5 text-fail/80", message: "Atlas could not prove that this installation belongs to the signed-in GitHub user." },
  "sync-failed": { tone: "border-fail/20 bg-fail/5 text-fail/80", message: "The installation was authorized, but repository synchronization failed. Check the migration and App permissions." },
};

export function RepositoriesPage({ data, githubStatus }: { data: WorkspaceData; githubStatus?: string }) {
  const activeRepositories = data.githubRepositories.filter((repository) => repository.syncStatus === "active");
  const feedback = githubStatus ? githubMessages[githubStatus] : null;
  return (
    <WorkspaceShell data={data} active="repositories" eyebrow="source authority" title="GitHub installations" description="Atlas observes only repositories explicitly granted to its GitHub App. Installation access—not a pasted URL—is the authorization boundary.">
      {feedback && <div className={cn("mt-7 rounded-xl border px-4 py-3 text-xs", feedback.tone)}>{feedback.message}</div>}
      <section className="mt-8 grid gap-4 xl:grid-cols-[1fr_0.72fr]">
        <div className="space-y-3">
          {activeRepositories.map((repository) => (
            <article key={repository.id} className="group rounded-2xl border border-primary/12 bg-[#101414] p-5 transition-colors hover:border-primary/25">
              <div className="flex flex-wrap items-start justify-between gap-4"><div className="flex gap-3"><span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><GitFork className="size-4" /></span><div><h2 className="text-sm font-semibold text-white/80">{repository.fullName}</h2><p className="mt-1 text-xs text-white/30">Installation #{repository.installationId} · synchronized {formatRelative(repository.lastSyncedAt)}</p></div></div><a href={repository.htmlUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-ok/15 bg-ok/5 px-2.5 py-1 font-mono text-[8px] text-ok/75">AUTHORIZED <ExternalLink className="size-2.5" /></a></div>
              <div className="mt-5 grid gap-3 sm:grid-cols-3"><MiniStatus icon={CheckCircle2} label="Access" value={repository.private ? "Private grant" : "Public grant"} /><MiniStatus icon={Code2} label="Default branch" value={repository.defaultBranch} /><MiniStatus icon={ShieldCheck} label="Patch scope" value="Approval-locked" /></div>
            </article>
          ))}
          {activeRepositories.length === 0 && <div className="rounded-2xl border border-dashed border-white/10 bg-[#0e1111] p-10 text-center"><LockKeyhole className="mx-auto size-5 text-white/20" /><p className="mt-3 text-sm text-white/50">No GitHub repositories authorized</p><p className="mx-auto mt-2 max-w-md text-xs leading-5 text-white/28">Install the Atlas GitHub App and select the repositories it may observe. Atlas does not accept repository URLs as proof of access.</p></div>}

          <div className="rounded-2xl border border-white/8 bg-black/15 p-5">
            <div className="flex items-start gap-3"><span className="grid size-9 place-items-center rounded-xl bg-warn/8 text-warn"><GitBranch className="size-4" /></span><div><p className="font-mono text-[8px] tracking-wider text-warn/60 uppercase">Built-in synthetic fixture</p><h3 className="mt-1 text-sm font-medium text-white/65">checkout-service</h3><p className="mt-1 text-xs text-white/28">Used only for the deterministic judge replay. This is not presented as an authorized GitHub connection.</p></div></div>
          </div>
        </div>
        <div className="space-y-4">
          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#101414] p-6">
            <div className="absolute -right-10 -top-10 size-32 rounded-full bg-primary/7 blur-3xl" />
            <div className="relative"><span className="grid size-10 place-items-center rounded-xl border border-white/8 bg-white/[0.035] text-primary"><GitFork className="size-5" /></span><h2 className="font-display mt-5 text-lg font-semibold">Authorize GitHub</h2><p className="mt-2 text-xs leading-5 text-white/35">Atlas verifies your GitHub identity, opens the official installation screen, and synchronizes only the repositories you select.</p>
              <div className="mt-5 space-y-3"><Policy label="Authorization" value="OAuth + PKCE" /><Policy label="Repository access" value="Installation token" /><Policy label="Uninstall behavior" value="Automatic unsync" /></div>
              {data.githubAppConfigured ? <Link href="/api/github/connect" className="mt-6 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground transition-all hover:-translate-y-0.5 hover:brightness-105"><GitFork className="size-3.5" /> Connect GitHub App</Link> : <div className="mt-6 rounded-xl border border-warn/15 bg-warn/[0.035] p-4"><p className="text-xs font-medium text-warn/80">App credentials required</p><p className="mt-2 text-[11px] leading-5 text-white/35">Create the GitHub App using <code className="text-white/55">docs/21_GITHUB_APP_SETUP.md</code>, then add its six server-only environment values.</p></div>}
            </div>
          </div>
          {data.githubInstallations.map((installation) => <div key={installation.id} className="rounded-xl border border-white/8 bg-[#101414] p-4"><div className="flex items-center justify-between gap-3"><div><p className="text-xs font-medium text-white/65">{installation.accountLogin}</p><p className="mt-1 font-mono text-[8px] text-white/25">INSTALLATION #{installation.id} · {installation.repositorySelection}</p></div><span className={cn("rounded-full border px-2 py-1 font-mono text-[8px] uppercase", installation.status === "active" ? "border-ok/15 text-ok/70" : "border-fail/15 text-fail/70")}>{installation.status}</span></div>{installation.status !== "active" && <p className="mt-3 flex items-center gap-2 text-[10px] text-white/30"><RefreshCw className="size-3" /> Reinstall to resume synchronization; history remains intact.</p>}</div>)}
        </div>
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
