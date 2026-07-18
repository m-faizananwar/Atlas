import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  BrainCircuit,
  Check,
  Clock3,
  GitBranch,
  Plus,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { WorkspaceData } from "@/lib/workspace";
import { cn } from "@/lib/utils";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";

export function WorkspaceHome({ data }: { data: WorkspaceData }) {
  const project = data.projects[0];
  return (
    <WorkspaceShell data={data} active="overview" eyebrow="overview" title={`Welcome back, ${data.user.fullName.split(" ")[0]}.`}>
      {!data.schemaReady && (
        <div className="mt-6 flex items-start gap-3 rounded-xl border border-warn/20 bg-warn/[0.045] p-4 text-xs leading-5 text-warn/75">
          <Sparkles className="mt-0.5 size-4 shrink-0" />
          <span>Your account session is live. Apply the workspace migration to persist projects and memberships.</span>
        </div>
      )}

      <section className="mt-8 grid gap-4 xl:grid-cols-[1.45fr_0.55fr]">
        <div className="grain relative overflow-hidden rounded-2xl border border-white/10 bg-[#101414] p-6 sm:p-7">
          <div aria-hidden className="absolute -top-44 -right-36 size-96 rounded-full bg-[radial-gradient(circle,rgba(138,233,208,0.18),transparent_67%)] blur-2xl" />
          <div className="relative">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2"><span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-full bg-ok opacity-55" /><span className="relative inline-flex size-2 rounded-full bg-ok" /></span><span className="font-mono text-[9px] tracking-[0.15em] text-ok uppercase">System supervised</span></div>
                <h2 className="font-display mt-4 text-2xl font-semibold tracking-tight">{project?.name || "No repository connected"}</h2>
                <p className="mt-2 text-sm text-white/42">{project?.repository_url || "Connect a GitHub repository to begin supervision."}</p>
              </div>
              <span className="rounded-full border border-white/10 bg-white/[0.035] px-3 py-1 font-mono text-[9px] text-white/40">{project ? "ACTIVE PROJECT" : "SETUP REQUIRED"}</span>
            </div>
            <div className="mt-9 grid gap-3 sm:grid-cols-3">
              <MiniMetric label="Release health" value="Ready" tone="text-primary" />
              <MiniMetric label="p95 latency" value="240 ms" tone="text-white" />
              <MiniMetric label="Open incidents" value={String(data.incidents.length)} tone={data.incidents.length ? "text-fail" : "text-ok"} />
            </div>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/app/control-room" className="inline-flex h-10 items-center gap-2 rounded-lg bg-white px-4 text-xs font-semibold text-black transition-colors hover:bg-white/90">Supervise release <ArrowUpRight className="size-3.5" /></Link>
              <Link href="/app/repositories" className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/10 bg-white/[0.025] px-4 text-xs font-medium text-white/55 transition-colors hover:bg-white/[0.06] hover:text-white"><Plus className="size-3.5" /> Connect repository</Link>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#101414] p-6">
          <div className="flex items-center justify-between"><p className="font-mono text-[9px] tracking-[0.15em] text-white/30 uppercase">Atlas body</p><Activity className="size-4 text-primary" /></div>
          <div className="mt-6 space-y-4">
            <BodyStatus label="Senses" state="online" tone="bg-ok" />
            <BodyStatus label="Nervous system" state="streaming" tone="bg-primary" />
            <BodyStatus label="Brain" state="watching" tone="bg-primary" />
            <BodyStatus label="Memory" state="persistent" tone="bg-warn" />
            <BodyStatus label="Hands" state="approval-locked" tone="bg-warn" />
          </div>
        </div>
      </section>

      <section className="mt-5 grid gap-4 lg:grid-cols-[1fr_0.8fr]">
        <div className="rounded-2xl border border-white/10 bg-[#101414] p-6">
          <div className="flex items-center justify-between"><div><p className="font-mono text-[9px] tracking-[0.15em] text-white/30 uppercase">Recent activity</p><h3 className="font-display mt-2 text-lg font-semibold">Release flight recorder</h3></div><Clock3 className="size-4 text-white/25" /></div>
          <div className="mt-6 space-y-0">
            <ActivityRow icon={Check} title="Baseline verified" detail="checkout-service · p95 240 ms" time="Now" tone="text-ok" />
            <ActivityRow icon={GitBranch} title="Release v2.8.0 staged" detail="3 commits · cache migration" time="4m" tone="text-primary" />
            <ActivityRow icon={ShieldCheck} title="Proof policy active" detail="red → green required before deploy" time="12m" tone="text-warn" />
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
