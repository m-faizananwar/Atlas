import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  BrainCircuit,
  Check,
  Clock3,
  GitBranch,
  Plus,
  Sparkles,
} from "lucide-react";
import type { WorkspaceData } from "@/lib/workspace";
import { cn } from "@/lib/utils";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";

import { FirstRun } from "@/components/workspace/first-run";

export function WorkspaceHome({ data }: { data: WorkspaceData }) {
  const project = data.projects[0];
  const repoCount = data.githubRepositories?.length ?? 0;
  const connected = repoCount > 0;
  return (
    <WorkspaceShell data={data} active="overview" eyebrow="overview" title={`Welcome back, ${data.user.fullName.split(" ")[0]}.`}>
      {!data.schemaReady && (
        <div className="mt-6 flex items-start gap-3 rounded-xl border border-warn/20 bg-warn/[0.045] p-4 text-xs leading-5 text-warn/75">
          <Sparkles className="mt-0.5 size-4 shrink-0" />
          <span>Your account session is live. Apply the workspace migration to persist projects and memberships.</span>
        </div>
      )}

      {!connected && <FirstRun hasRepositories={connected} />}

      <section className="mt-8 grid gap-4 xl:grid-cols-[1.45fr_0.55fr]">
        <div className="grain relative overflow-hidden rounded-2xl border border-white/10 bg-[#101414] p-6 sm:p-7">
          <div aria-hidden className="absolute -top-44 -right-36 size-96 rounded-full bg-[radial-gradient(circle,rgba(138,233,208,0.18),transparent_67%)] blur-2xl" />
          <div className="relative">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2"><span className="relative flex size-2"><span className={`absolute inline-flex size-full rounded-full opacity-55 ${connected ? "animate-ping bg-ok" : "bg-white/25"}`} /><span className={`relative inline-flex size-2 rounded-full ${connected ? "bg-ok" : "bg-white/25"}`} /></span><span className={`font-mono text-[9px] tracking-[0.15em] uppercase ${connected ? "text-ok" : "text-white/35"}`}>{connected ? "System supervised" : "Nothing connected yet"}</span></div>
                <h2 className="font-display mt-4 text-2xl font-semibold tracking-tight">{project?.name || "No repository connected"}</h2>
                <p className="mt-2 text-sm text-white/42">{project?.repository_url || "Connect a GitHub repository to begin supervision."}</p>
              </div>
              <span className="rounded-full border border-white/10 bg-white/[0.035] px-3 py-1 font-mono text-[9px] text-white/40">{project ? "ACTIVE PROJECT" : "SETUP REQUIRED"}</span>
            </div>
            <div className="mt-9 grid gap-3 sm:grid-cols-3">
              <MiniMetric label="Connected repositories" value={String(repoCount)} tone={repoCount ? "text-primary" : "text-white/40"} />
              {/* Real count of the releases/deployments read from GitHub for the
                  connected repo, matching the Recent Activity list below. Zero
                  only when there is genuinely no release history to read. */}
              <MiniMetric label="Deployments tracked" value={String(data.deployments.length)} tone={data.deployments.length ? "text-primary" : "text-white/40"} />
              <MiniMetric label="Open incidents" value={String(data.incidents.length)} tone={data.incidents.length ? "text-fail" : "text-white/40"} />
            </div>
            <div className="mt-7 flex flex-wrap gap-3">
              {connected ? (
                <>
                  <Link href="/app/repositories" className="inline-flex h-10 items-center gap-2 rounded-lg bg-white px-4 text-xs font-semibold text-black transition-all hover:-translate-y-0.5 hover:bg-white/90">Open repository tools <ArrowUpRight className="size-3.5" /></Link>
                  <Link href="/demo" className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/10 bg-white/[0.025] px-4 text-xs font-medium text-white/55 transition-all hover:-translate-y-0.5 hover:bg-white/[0.06] hover:text-white">Open the sandbox</Link>
                </>
              ) : (
                <Link href="/app/repositories" className="inline-flex h-10 items-center gap-2 rounded-lg bg-white px-4 text-xs font-semibold text-black transition-all hover:-translate-y-0.5 hover:bg-white/90"><Plus className="size-3.5" /> Connect a repository</Link>
              )}
            </div>
          </div>
        </div>

        {/* This panel showed five hardcoded rows — Senses online, Nervous
            system streaming, Brain watching — with animated green dots and no
            backing signal, on the first screen after login. It read as live
            subsystem health for a system that was monitoring nothing.

            It now reports configuration state the page can actually verify.
            Less dramatic, but every row is checkable, and a capability that is
            off says so rather than glowing green. */}
        <div className="rounded-2xl border border-white/10 bg-[#101414] p-6">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[9px] tracking-[0.15em] text-white/30 uppercase">
              This workspace
            </p>
            <Activity className="text-primary size-4" />
          </div>
          <div className="mt-6 space-y-4">
            <BodyStatus
              label="Repository access"
              state={connected ? `${repoCount} connected` : "none"}
              tone={connected ? "bg-ok" : "bg-white/25"}
            />
            <BodyStatus
              label="Release history"
              state={connected ? "reading from GitHub" : "needs a repository"}
              tone={connected ? "bg-primary" : "bg-white/25"}
            />
            <BodyStatus
              label="Workspace storage"
              state={data.schemaReady ? "persistent" : "migration pending"}
              tone={data.schemaReady ? "bg-ok" : "bg-warn"}
            />
            <BodyStatus label="Recovery" state="approval-locked" tone="bg-warn" />
            <BodyStatus label="Live telemetry" state="not connected" tone="bg-white/25" />
          </div>
          <p className="mt-5 border-t border-white/8 pt-4 text-[11px] leading-relaxed text-white/30">
            Atlas does not ingest production telemetry. Incident supervision runs
            against its seeded scenario in the control room.
          </p>
        </div>
      </section>

      <section className="mt-5 grid gap-4 lg:grid-cols-[1fr_0.8fr]">
        <div className="rounded-2xl border border-white/10 bg-[#101414] p-6">
          <div className="flex items-center justify-between"><div><p className="font-mono text-[9px] tracking-[0.15em] text-white/30 uppercase">Recent activity</p><h3 className="font-display mt-2 text-lg font-semibold">Release flight recorder</h3></div><Clock3 className="size-4 text-white/25" /></div>
          <div className="mt-6 space-y-0">
            {data.deployments.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/10 px-5 py-8 text-center">
                <p className="text-sm text-white/55">
                  {connected ? "No releases to read yet." : "No activity yet."}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-white/35">
                  {connected
                    ? "Real releases and deployments from your connected repository appear here. "
                    : "Connect a repository and its release history appears here. "}
                  To walk the full incident workflow now, open the{" "}
                  <Link href="/demo" className="text-primary underline decoration-dotted underline-offset-4">labelled sandbox</Link>.
                </p>
              </div>
            ) : (
              data.deployments.map((deployment) => {
                const failed = /fail|error/i.test(deployment.status);
                const detail = [
                  deployment.commitSha ?? "no sha",
                  deployment.environment || null,
                  deployment.risk != null ? `risk ${deployment.risk}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <ActivityRow
                    key={deployment.id}
                    icon={GitBranch}
                    title={`${deployment.version} · ${deployment.status}`}
                    detail={detail}
                    time={
                      deployment.createdAt
                        ? new Date(deployment.createdAt).toLocaleDateString()
                        : ""
                    }
                    tone={failed ? "text-fail" : "text-primary"}
                  />
                );
              })
            )}
          </div>
        </div>
        <Link href="/app/memory" className="group rounded-2xl border border-white/10 bg-[#101414] p-6 transition-colors hover:border-primary/20 hover:bg-primary/[0.025]">
          <p className="font-mono text-[9px] tracking-[0.15em] text-white/30 uppercase">Engineering memory</p>
          <h3 className="font-display mt-2 text-lg font-semibold">{data.memories[0]?.title || "Learning starts after recovery."}</h3>
          <p className="mt-3 text-xs leading-5 text-white/38">{data.memories[0]?.summary || "Completed incidents become evidence-linked memories Atlas can retrieve during the next similar release."}</p>
          <div className="mt-6 flex items-center gap-3 rounded-xl border border-dashed border-white/10 p-5"><BrainCircuit className="size-5 text-primary/60" /><div><p className="text-xs text-white/60">{data.memories.length} retrievable memory</p><p className="mt-1 font-mono text-[9px] text-white/25">Open memory library →</p></div></div>
        </Link>
      </section>
    </WorkspaceShell>
  );
}

function MiniMetric({ label, value, tone }: { label: string; value: string; tone: string }) {
  return <div className="rounded-xl border border-white/8 bg-black/15 p-4"><p className="font-mono text-[9px] text-white/30 uppercase">{label}</p><p className={cn("mt-2 text-lg font-semibold", tone)}>{value}</p></div>;
}

function BodyStatus({ label, state, tone }: { label: string; state: string; tone: string }) {
  return <div className="flex items-center gap-3 text-xs"><span className={cn("size-1.5 rounded-full", tone)} /><span className="text-white/55">{label}</span><span className="ml-auto font-mono text-[9px] text-white/30">{state}</span></div>;
}

function ActivityRow({ icon: Icon, title, detail, time, tone }: { icon: typeof Check; title: string; detail: string; time: string; tone: string }) {
  return <div className="grid grid-cols-[30px_1fr_auto] gap-3 border-b border-white/7 py-4 last:border-0"><span className={cn("grid size-7 place-items-center rounded-lg bg-white/[0.035]", tone)}><Icon className="size-3.5" /></span><div><p className="text-xs font-medium text-white/70">{title}</p><p className="mt-1 font-mono text-[9px] text-white/28">{detail}</p></div><span className="font-mono text-[9px] text-white/20">{time}</span></div>;
}
