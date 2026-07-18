import Link from "next/link";
import type { Route } from "next";
import type { ReactNode } from "react";
import {
  Boxes,
  BrainCircuit,
  CircleUserRound,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Radio,
  Settings,
  TriangleAlert,
} from "lucide-react";
import { signOut } from "@/app/auth/actions";
import type { WorkspaceData } from "@/lib/workspace";
import { cn } from "@/lib/utils";

export type WorkspaceSection = "overview" | "deployments" | "incidents" | "repositories" | "memory" | "settings";

const nav: Array<{ id: WorkspaceSection; name: string; href: Route; icon: typeof LayoutDashboard }> = [
  { id: "overview", name: "Overview", href: "/app", icon: LayoutDashboard },
  { id: "deployments", name: "Deployments", href: "/app/deployments", icon: Boxes },
  { id: "incidents", name: "Incidents", href: "/app/incidents", icon: TriangleAlert },
  { id: "repositories", name: "Repositories", href: "/app/repositories", icon: GitBranch },
  { id: "memory", name: "Engineering memory", href: "/app/memory", icon: BrainCircuit },
];

export function WorkspaceShell({
  data,
  active,
  eyebrow,
  title,
  description,
  children,
}: {
  data: WorkspaceData;
  active: WorkspaceSection;
  eyebrow: string;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-svh bg-[#0a0d0d] text-white">
      <div aria-hidden className="pointer-events-none fixed inset-0 opacity-[0.12] [background-image:radial-gradient(rgba(255,255,255,0.42)_0.5px,transparent_0.7px)] [background-size:42px_42px] [mask-image:linear-gradient(to_bottom,black,transparent_80%)]" />
      <div className="relative mx-auto flex min-h-svh max-w-[1600px]">
        <aside className="sticky top-0 hidden h-svh w-[244px] shrink-0 flex-col border-r border-white/8 bg-[#090c0c]/90 backdrop-blur-xl lg:flex">
          <div className="flex h-16 items-center border-b border-white/8 px-5">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="font-display grid size-7 place-items-center rounded-lg bg-white text-sm font-bold text-black">✦</span>
              <span className="font-display text-[17px] font-semibold">atlas</span>
            </Link>
          </div>
          <div className="px-3 pt-4">
            <Link href="/app/settings" className="flex w-full items-center gap-3 rounded-xl border border-white/8 bg-white/[0.035] px-3 py-2.5 text-left transition-colors hover:bg-white/[0.06]">
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary/12 text-xs font-semibold text-primary">{data.workspace.name.slice(0, 1).toUpperCase()}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-medium text-white/80">{data.workspace.name}</span>
                <span className="block font-mono text-[9px] uppercase tracking-wider text-white/30">{data.role}</span>
              </span>
            </Link>
          </div>
          <nav className="mt-5 flex-1 space-y-1 px-3">
            <p className="px-3 pb-2 font-mono text-[9px] tracking-[0.17em] text-white/25 uppercase">Workspace</p>
            {nav.map((item) => (
              <Link key={item.id} href={item.href} className={cn("flex h-9 items-center gap-3 rounded-lg px-3 text-xs transition-colors", active === item.id ? "bg-primary/[0.09] text-primary shadow-[inset_2px_0_0_rgba(145,234,210,0.75)]" : "text-white/42 hover:bg-white/[0.035] hover:text-white/75")}>
                <item.icon className="size-4" strokeWidth={1.7} />
                {item.name}
                {item.id === "incidents" && data.incidents.length > 0 && <span className="ml-auto rounded-full bg-fail/10 px-1.5 py-0.5 font-mono text-[8px] text-fail">{data.incidents.length}</span>}
              </Link>
            ))}
            <p className="px-3 pt-7 pb-2 font-mono text-[9px] tracking-[0.17em] text-white/25 uppercase">Manage</p>
            <Link href="/app/settings" className={cn("flex h-9 items-center gap-3 rounded-lg px-3 text-xs transition-colors", active === "settings" ? "bg-primary/[0.09] text-primary shadow-[inset_2px_0_0_rgba(145,234,210,0.75)]" : "text-white/42 hover:bg-white/[0.035] hover:text-white/75")}><Settings className="size-4" /> Settings</Link>
          </nav>
          <div className="border-t border-white/8 p-3">
            <div className="flex items-center gap-2.5 rounded-xl px-2 py-2">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/[0.07] text-white/50"><CircleUserRound className="size-4" /></span>
              <span className="min-w-0 flex-1"><span className="block truncate text-[11px] font-medium text-white/70">{data.user.fullName}</span><span className="block truncate text-[9px] text-white/30">{data.user.email}</span></span>
              <form action={signOut}><button type="submit" aria-label="Sign out" className="grid size-8 place-items-center rounded-lg text-white/25 transition-colors hover:bg-white/5 hover:text-white/70"><LogOut className="size-3.5" /></button></form>
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1 px-5 py-6 sm:px-8 lg:px-10 lg:py-8 xl:px-14">
          <div className="mb-5 flex gap-2 overflow-x-auto pb-1 lg:hidden">
            {nav.map((item) => <Link key={item.id} href={item.href} className={cn("shrink-0 rounded-full border px-3 py-1.5 text-[10px]", active === item.id ? "border-primary/35 bg-primary/10 text-primary" : "border-white/10 text-white/40")}>{item.name}</Link>)}
          </div>
          <header className="flex flex-wrap items-start justify-between gap-4 border-b border-white/8 pb-6">
            <div>
              <p className="font-mono text-[9px] tracking-[0.16em] text-white/30 uppercase">{data.workspace.name} / {eyebrow}</p>
              <h1 className="font-display mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
              {description && <p className="mt-2 max-w-2xl text-xs leading-5 text-white/38">{description}</p>}
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden rounded-full border border-white/8 px-2.5 py-1 font-mono text-[8px] tracking-wider text-white/25 uppercase sm:inline">{data.provider} storage</span>
              <Link href="/app/control-room" className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground transition-all hover:-translate-y-0.5 hover:brightness-105"><Radio className="size-3.5" /> Open control room</Link>
            </div>
          </header>
          {children}
        </main>
      </div>
    </div>
  );
}
