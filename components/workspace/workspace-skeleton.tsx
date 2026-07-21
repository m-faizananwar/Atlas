import Link from "next/link";
import { Settings } from "lucide-react";
import { nav, type WorkspaceSection } from "@/components/workspace/workspace-shell";
import { cn } from "@/lib/utils";

/**
 * The loading state for a workspace route.
 *
 * Every `/app` route is `force-dynamic`, so Next cannot serve a prefetched
 * payload for it. Without a `loading.tsx` boundary the router has nothing to
 * render on click and simply holds the previous page — fully drawn, fully
 * interactive-looking — until the server render lands. Clicking a tab appeared
 * to do nothing at all for several seconds.
 *
 * This is that boundary. It matters that it reproduces the real chrome rather
 * than showing a centred spinner: the sidebar is identical and the tab the
 * operator just clicked is already marked active, so the click is acknowledged
 * on the next frame and only the content region is visibly pending. The
 * navigation reads as instant even though the data has not arrived.
 *
 * The placeholder blocks deliberately approximate the real layout's shape.
 * A skeleton that does not match what follows trades one jarring moment for
 * another.
 */
export function WorkspaceSkeleton({ active }: { active: WorkspaceSection }) {
  return (
    <div className="workspace-canvas min-h-svh bg-[#070909] text-white">
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 opacity-[0.12] [background-image:radial-gradient(rgba(255,255,255,0.42)_0.5px,transparent_0.7px)] [background-size:42px_42px] [mask-image:linear-gradient(to_bottom,black,transparent_80%)]"
      />
      <div className="relative mx-auto flex min-h-svh max-w-[1600px]">
        <aside className="app-sidebar sticky top-0 hidden h-svh w-[252px] shrink-0 flex-col border-r border-white/8 backdrop-blur-2xl lg:flex">
          <div className="flex h-16 items-center border-b border-white/8 px-5">
            <span className="font-display text-sm font-semibold tracking-tight">Atlas</span>
          </div>

          <div className="px-3 py-4">
            <div className="h-9 animate-pulse rounded-lg bg-white/[0.045]" />
          </div>

          {/* Real links, not placeholders — the rail stays usable while the
              content loads, so a mis-click can be corrected immediately. */}
          <nav className="flex flex-1 flex-col gap-0.5 px-3">
            {nav.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                aria-current={active === item.id ? "page" : undefined}
                className={cn(
                  "group relative flex h-9 items-center gap-3 rounded-lg px-3 text-xs transition-all duration-200",
                  active === item.id
                    ? "bg-primary/[0.10] text-primary font-medium"
                    : "text-white/42 hover:translate-x-0.5 hover:bg-white/[0.045] hover:text-white/85",
                )}
              >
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
              </Link>
            ))}
          </nav>

          <div className="border-t border-white/8 p-3">
            <Link
              href="/app/settings"
              aria-current={active === "settings" ? "page" : undefined}
              className={cn(
                "group relative flex h-9 items-center gap-3 rounded-lg px-3 text-xs transition-all duration-200",
                active === "settings"
                  ? "bg-primary/[0.10] text-primary font-medium"
                  : "text-white/42 hover:translate-x-0.5 hover:bg-white/[0.045] hover:text-white/85",
              )}
            >
              <Settings
                className={cn(
                  "size-4 shrink-0 transition-all duration-200",
                  active === "settings" ? "text-primary" : "text-white/35 group-hover:text-white/70",
                )}
                strokeWidth={1.7}
              />
              Settings
            </Link>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 border-b border-white/8 bg-[#0a0d0d]/85 backdrop-blur-xl">
            <div className="mx-auto w-full max-w-5xl px-6 py-7">
              <div className="h-2.5 w-24 animate-pulse rounded bg-white/[0.06]" />
              <div className="mt-3 h-7 w-64 animate-pulse rounded bg-white/[0.075]" />
              <div className="mt-3 h-3 w-96 max-w-full animate-pulse rounded bg-white/[0.045]" />
            </div>
          </header>

          <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-8">
            <span className="sr-only" role="status">
              Loading
            </span>
            <div className="grid gap-3 sm:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-24 animate-pulse rounded-2xl border border-white/8 bg-[#101414]"
                  style={{ animationDelay: `${i * 90}ms` }}
                />
              ))}
            </div>
            <div className="mt-8 space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-16 animate-pulse rounded-xl border border-white/8 bg-[#101414]"
                  style={{ animationDelay: `${(i + 3) * 90}ms` }}
                />
              ))}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
