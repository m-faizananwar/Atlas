import Link from "next/link";
import type { Route } from "next";
import {
  Activity,
  ArrowUpRight,
  Boxes,
  BrainCircuit,
  Check,
  ChevronRight,
  CircleUserRound,
  Clock3,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Plus,
  Radio,
  Settings,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { signOut } from "@/app/auth/actions";
import { cn } from "@/lib/utils";

type Project = { id: string; name: string; service_name?: string | null; repository_url?: string | null };

const nav: Array<{ name: string; href: Route; icon: typeof LayoutDashboard; active?: boolean }> = [
  { name: "Overview", href: "/app", icon: LayoutDashboard, active: true },
  { name: "Deployments", href: "/app/control-room", icon: Boxes },
  { name: "Incidents", href: "/app/control-room", icon: TriangleAlert },
  { name: "Repositories", href: "/app", icon: GitBranch },
  { name: "Engineering memory", href: "/app", icon: BrainCircuit },
];

export function WorkspaceHome({
  email,
  fullName,
  workspaceName,
  role,
  projects,
  schemaReady,
  previewMode = false,
}: {
  email: string;
  fullName: string;
  workspaceName: string;
  role: string;
  projects: Project[];
  schemaReady: boolean;
  previewMode?: boolean;
}) {
  const project = projects[0];
  return (
    <div className="min-h-svh bg-[#0a0d0d] text-white">
      <div aria-hidden className="pointer-events-none fixed inset-0 opacity-[0.12] [background-image:radial-gradient(rgba(255,255,255,0.42)_0.5px,transparent_0.7px)] [background-size:42px_42px] [mask-image:linear-gradient(to_bottom,black,transparent_80%)]" />
      <div className="relative mx-auto flex min-h-svh max-w-[1600px]">
        <aside className="sticky top-0 hidden h-svh w-[244px] shrink-0 flex-col border-r border-white/8 bg-[#090c0c]/85 backdrop-blur-xl lg:flex">
          <div className="flex h-16 items-center border-b border-white/8 px-5">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="font-display grid size-7 place-items-center rounded-lg bg-white text-sm font-bold text-black">✦</span>
              <span className="font-display text-[17px] font-semibold">atlas</span>
            </Link>
          </div>
          <div className="px-3 pt-4">
            <button className="flex w-full items-center gap-3 rounded-xl border border-white/8 bg-white/[0.035] px-3 py-2.5 text-left">
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary/12 text-xs font-semibold text-primary">{workspaceName.slice(0, 1).toUpperCase()}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-medium text-white/80">{workspaceName}</span>
                <span className="block font-mono text-[9px] uppercase tracking-wider text-white/30">{previewMode ? "MVP workspace" : role}</span>
              </span>
              <ChevronRight className="size-3.5 text-white/25" />
            </button>
          </div>
          <nav className="mt-5 flex-1 space-y-1 px-3">
            <p className="px-3 pb-2 font-mono text-[9px] tracking-[0.17em] text-white/25 uppercase">Workspace</p>
            {nav.map((item) => (
              <Link key={item.name} href={item.href} className={cn("flex h-9 items-center gap-3 rounded-lg px-3 text-xs transition-colors", item.active ? "bg-primary/[0.09] text-primary shadow-[inset_2px_0_0_rgba(145,234,210,0.75)]" : "text-white/42 hover:bg-white/[0.035] hover:text-white/75")}>
                <item.icon className="size-4" strokeWidth={1.7} />
                {item.name}
                {item.name === "Incidents" && <span className="ml-auto rounded-full bg-fail/10 px-1.5 py-0.5 font-mono text-[8px] text-fail">1</span>}
              </Link>
            ))}
            <p className="px-3 pt-7 pb-2 font-mono text-[9px] tracking-[0.17em] text-white/25 uppercase">Manage</p>
            <Link href="/app" className="flex h-9 items-center gap-3 rounded-lg px-3 text-xs text-white/42 transition-colors hover:bg-white/[0.035] hover:text-white/75"><Settings className="size-4" /> Settings</Link>
          </nav>
          <div className="border-t border-white/8 p-3">
            <div className="flex items-center gap-2.5 rounded-xl px-2 py-2">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/[0.07] text-white/50"><CircleUserRound className="size-4" /></span>
              <span className="min-w-0 flex-1"><span className="block truncate text-[11px] font-medium text-white/70">{fullName}</span><span className="block truncate text-[9px] text-white/30">{email}</span></span>
              <form action={signOut}><button type="submit" aria-label="Sign out" className="grid size-8 place-items-center rounded-lg text-white/25 transition-colors hover:bg-white/5 hover:text-white/70"><LogOut className="size-3.5" /></button></form>
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1 px-5 py-6 sm:px-8 lg:px-10 lg:py-8 xl:px-14">
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/8 pb-6">
            <div>
              <p className="font-mono text-[9px] tracking-[0.16em] text-white/30 uppercase">{workspaceName} / overview</p>
              <h1 className="font-display mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Welcome back, {fullName.split(" ")[0]}.</h1>
            </div>
            <div className="flex items-center gap-2">
              <Link href="/demo" className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/10 bg-white/[0.025] px-3.5 text-xs font-medium text-white/55 transition-colors hover:bg-white/[0.06] hover:text-white">Guest sandbox</Link>
              <Link href="/app/control-room" className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground transition-all hover:-translate-y-0.5 hover:brightness-105"><Radio className="size-3.5" /> Open control room</Link>
            </div>
          </header>

          {!schemaReady && (
            <div className="mt-6 flex items-start gap-3 rounded-xl border border-warn/20 bg-warn/[0.045] p-4 text-xs leading-5 text-warn/75">
              <Sparkles className="mt-0.5 size-4 shrink-0" />
              <span>Your account session is live. Apply the workspace migration to persist projects and memberships; the controlled checkout project remains available meanwhile.</span>
            </div>
          )}

          {previewMode && (
            <div className="mt-6 flex items-center justify-between gap-4 rounded-xl border border-primary/15 bg-primary/[0.035] px-4 py-3 text-xs text-primary/70">
              <span>This local MVP workspace is ready now. Account persistence can be connected after the core product is complete.</span>
              <span className="shrink-0 rounded-full border border-primary/20 px-2.5 py-1 font-mono text-[8px] tracking-wider uppercase">MVP session</span>
            </div>
          )}

          <section className="mt-8 grid gap-4 xl:grid-cols-[1.45fr_0.55fr]">
            <div className="grain relative overflow-hidden rounded-2xl border border-white/10 bg-[#101414] p-6 sm:p-7">
              <div aria-hidden className="absolute -top-44 -right-36 size-96 rounded-full bg-[radial-gradient(circle,rgba(138,233,208,0.18),transparent_67%)] blur-2xl" />
              <div className="relative">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2"><span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-full bg-ok opacity-55" /><span className="relative inline-flex size-2 rounded-full bg-ok" /></span><span className="font-mono text-[9px] tracking-[0.15em] text-ok uppercase">System supervised</span></div>
                    <h2 className="font-display mt-4 text-2xl font-semibold tracking-tight">{project?.name || "checkout-service"}</h2>
                    <p className="mt-2 text-sm text-white/42">{project?.repository_url || "Controlled synthetic target · release v2.8.0 staged"}</p>
                  </div>
                  <span className="rounded-full border border-white/10 bg-white/[0.035] px-3 py-1 font-mono text-[9px] text-white/40">STARTER PROJECT</span>
                </div>
                <div className="mt-9 grid gap-3 sm:grid-cols-3">
                  <MiniMetric label="Release health" value="Ready" tone="text-primary" />
                  <MiniMetric label="p95 latency" value="240 ms" tone="text-white" />
                  <MiniMetric label="Open incidents" value="0" tone="text-ok" />
                </div>
                <div className="mt-7 flex flex-wrap gap-3">
                  <Link href="/app/control-room" className="inline-flex h-10 items-center gap-2 rounded-lg bg-white px-4 text-xs font-semibold text-black transition-colors hover:bg-white/90">Supervise release <ArrowUpRight className="size-3.5" /></Link>
                  <button disabled title="Repository connections follow the controlled hackathon target" className="inline-flex h-10 cursor-not-allowed items-center gap-2 rounded-lg border border-white/10 bg-white/[0.025] px-4 text-xs font-medium text-white/35"><Plus className="size-3.5" /> Connect repository · soon</button>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#101414] p-6">
              <div className="flex items-center justify-between"><p className="font-mono text-[9px] tracking-[0.15em] text-white/30 uppercase">Atlas body</p><Activity className="size-4 text-primary" /></div>
              <div className="mt-6 space-y-4">
                <BodyStatus label="Senses" state="online" tone="bg-ok" />
                <BodyStatus label="Nervous system" state="streaming" tone="bg-primary" />
                <BodyStatus label="Brain" state="watching" tone="bg-primary" />
                <BodyStatus label="Memory" state={previewMode ? "session" : schemaReady ? "persistent" : "local"} tone="bg-warn" />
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
            <div className="rounded-2xl border border-white/10 bg-[#101414] p-6">
              <p className="font-mono text-[9px] tracking-[0.15em] text-white/30 uppercase">Engineering memory</p>
              <h3 className="font-display mt-2 text-lg font-semibold">Learning starts after recovery.</h3>
              <p className="mt-3 text-xs leading-5 text-white/38">Completed incidents become evidence-linked memories Atlas can retrieve during the next similar release.</p>
              <div className="mt-6 rounded-xl border border-dashed border-white/10 p-5 text-center"><BrainCircuit className="mx-auto size-5 text-white/25" /><p className="mt-3 text-xs text-white/35">No recovered incidents yet</p></div>
            </div>
          </section>
        </main>
      </div>
    </div>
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
