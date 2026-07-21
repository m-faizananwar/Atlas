import Link from "next/link";
import type { Route } from "next";
import type { ReactNode } from "react";
import {
  Boxes,
  BrainCircuit,
  CircleUserRound,
  FlaskConical,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Settings,
  TriangleAlert,
} from "lucide-react";
import { signOut } from "@/app/auth/actions";
import type { WorkspaceData } from "@/lib/workspace";
import { cn } from "@/lib/utils";
import { WorkspaceSwitcher } from "@/components/workspace/workspace-switcher";

export type WorkspaceSection = "overview" | "deployments" | "incidents" | "repositories" | "memory" | "settings";

export const nav: Array<{ id: WorkspaceSection; name: string; href: Route; icon: typeof LayoutDashboard }> = [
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
    <div className="workspace-canvas min-h-svh bg-[#070909] text-white">
      <div aria-hidden className="pointer-events-none fixed inset-0 opacity-[0.12] [background-image:radial-gradient(rgba(255,255,255,0.42)_0.5px,transparent_0.7px)] [background-size:42px_42px] [mask-image:linear-gradient(to_bottom,black,transparent_80%)]" />
      <div className="relative mx-auto flex min-h-svh max-w-[1600px]">
        <aside className="app-sidebar sticky top-0 hidden h-svh w-[252px] shrink-0 flex-col border-r border-white/8 backdrop-blur-2xl lg:flex">
          <div className="flex h-16 items-center border-b border-white/8 px-5">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="font-display grid size-7 place-items-center rounded-lg bg-white text-sm font-bold text-black">✦</span>
              <span className="font-display text-[17px] font-semibold">atlas</span>
            </Link>
          </div>
          <div className="px-3 pt-4">
            <WorkspaceSwitcher currentId={data.workspace.id} workspaces={data.workspaces} />
          </div>
          <nav className="mt-5 flex-1 space-y-1 px-3">
            <p className="px-3 pb-2 font-mono text-[9px] tracking-[0.17em] text-white/25 uppercase">Workspace</p>
            {nav.map((item, index) => (
              <Link
                key={item.id}
                href={item.href}
                prefetch
                aria-current={active === item.id ? "page" : undefined}
                // Staggered so the rail resolves top-to-bottom instead of
                // appearing all at once; the delay is per-index and tiny.
                style={{ animationDelay: `${index * 28}ms` }}
                className={cn(
                  "group animate-rise relative flex h-9 items-center gap-3 rounded-lg px-3 text-xs transition-all duration-200",
                  active === item.id
                    ? "bg-primary/[0.10] text-primary font-medium"
                    : "text-white/42 hover:translate-x-0.5 hover:bg-white/[0.045] hover:text-white/85",
                )}
              >
                {/* The active marker is its own element so it can animate in
                    rather than being an inset shadow that pops. */}
                <span
                  className={cn(
                    "bg-primary absolute top-1/2 left-0 h-4 w-[2px] -translate-y-1/2 rounded-r transition-all duration-200",
                    active === item.id ? "opacity-100" : "h-0 opacity-0",
                  )}
                />
                <item.icon
                  className={cn(
                    "size-4 shrink-0 transition-all duration-200",
                    active === item.id ? "text-primary" : "text-white/35 group-hover:text-white/70",
                  )}
                  strokeWidth={1.7}
                />
                {item.name}
                {item.id === "incidents" && data.incidents.length > 0 && (
                  <span className="bg-fail/12 text-fail ml-auto rounded-full px-1.5 py-0.5 font-mono text-[8px]">
                    {data.incidents.length}
                  </span>
                )}
              </Link>
            ))}
            <p className="px-3 pt-7 pb-2 font-mono text-[9px] tracking-[0.17em] text-white/25 uppercase">Manage</p>
            <Link
              href="/app/settings"
              prefetch
              aria-current={active === "settings" ? "page" : undefined}
              className={cn(
                "group relative flex h-9 items-center gap-3 rounded-lg px-3 text-xs transition-all duration-200",
                active === "settings"
                  ? "bg-primary/[0.10] text-primary font-medium"
                  : "text-white/42 hover:translate-x-0.5 hover:bg-white/[0.045] hover:text-white/85",
              )}
            >
              <span
                className={cn(
                  "bg-primary absolute top-1/2 left-0 h-4 w-[2px] -translate-y-1/2 rounded-r transition-all duration-200",
                  active === "settings" ? "opacity-100" : "h-0 opacity-0",
                )}
              />
              <Settings
                className={cn(
                  "size-4 shrink-0 transition-all duration-200",
                  active === "settings" ? "text-primary" : "text-white/35 group-hover:text-white/70",
                )}
                strokeWidth={1.7}
              />
              Settings
            </Link>
          </nav>
          <div className="border-t border-white/8 p-3">
            <div className="flex items-center gap-2.5 rounded-xl px-2 py-2">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/[0.07] text-white/50"><CircleUserRound className="size-4" /></span>
              <span className="min-w-0 flex-1"><span className="block truncate text-[11px] font-medium text-white/70">{data.user.fullName}</span><span className="block truncate text-[9px] text-white/30">{data.user.email}</span></span>
              <form action={signOut}><button type="submit" aria-label="Sign out" className="grid size-8 place-items-center rounded-lg text-white/25 transition-colors hover:bg-white/5 hover:text-white/70"><LogOut className="size-3.5" /></button></form>
            </div>
          </div>
        </aside>

        <main className="app-main stagger-children min-w-0 flex-1 px-5 py-6 sm:px-8 lg:px-10 lg:py-8 xl:px-14">
          <div className="mb-4 lg:hidden">
            <WorkspaceSwitcher currentId={data.workspace.id} workspaces={data.workspaces} />
          </div>
          <div className="mb-5 flex gap-2 overflow-x-auto pb-1 lg:hidden">
            {nav.map((item) => <Link key={item.id} href={item.href} prefetch className={cn("shrink-0 rounded-full border px-3 py-1.5 text-[10px]", active === item.id ? "border-primary/35 bg-primary/10 text-primary" : "border-white/10 text-white/40")}>{item.name}</Link>)}
          </div>
          <header className="workspace-header flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-white/9 px-5 py-5">
            <div>
              <p className="font-mono text-[9px] tracking-[0.16em] text-white/30 uppercase">{data.workspace.name} / {eyebrow}</p>
              <h1 className="font-display mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
              {description && <p className="mt-2 max-w-2xl text-xs leading-5 text-white/38">{description}</p>}
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden rounded-full border border-white/8 px-2.5 py-1 font-mono text-[8px] tracking-wider text-white/25 uppercase sm:inline">{data.provider} storage</span>
              {/* This was "Open control room" as the primary action on every
                  workspace page. The control room runs the seeded
                  checkout-service scenario and never touches a connected
                  repository, so the most prominent button in a workspace led
                  away from the user's own code to a synthetic service — which
                  reads as the product having no point.

                  The primary action is now the tools that actually operate on
                  the connected repository. The sandbox is still reachable, as
                  a secondary control that says what it is. */}
              {(data.githubRepositories?.length ?? 0) > 0 ? (
                <>
                  {/* The sandbox opens as its own standalone page, not as a
                      workspace tab wearing mismatched chrome. */}
                  <Link
                    href="/demo"
                    className="hidden h-9 items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-white/55 transition-all hover:-translate-y-0.5 hover:bg-white/[0.07] hover:text-white sm:inline-flex"
                  >
                    <FlaskConical className="size-3.5" /> Sandbox demo
                  </Link>
                  <Link
                    href="/app/repositories"
                    className="bg-primary text-primary-foreground inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold transition-all hover:-translate-y-0.5 hover:brightness-105"
                  >
                    <GitBranch className="size-3.5" /> Repository tools
                  </Link>
                </>
              ) : (
                <Link
                  href="/app/repositories"
                  className="bg-primary text-primary-foreground inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold transition-all hover:-translate-y-0.5 hover:brightness-105"
                >
                  <GitBranch className="size-3.5" /> Connect a repository
                </Link>
              )}
            </div>
          </header>
          {children}
        </main>
      </div>
    </div>
  );
}
