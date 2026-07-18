"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, LogIn, Play, UserPlus } from "lucide-react";
import { cn } from "@/lib/utils";

export function SiteNav() {
  const [scrolled, setScrolled] = React.useState(false);

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className="fixed inset-x-0 top-0 z-50 flex justify-center px-3 pt-3 sm:px-4 sm:pt-4">
      <nav
        className={cn(
          "glass-pill relative flex items-center gap-8 rounded-full py-2 pr-2 pl-4 transition-shadow duration-500 sm:gap-12",
          scrolled ? "is-scrolled" : "shadow-none"
        )}
      >
        <a href="#top" className="flex shrink-0 items-center gap-2.5">
          <span className="font-display flex size-7 items-center justify-center rounded-[0.5rem] bg-white text-base font-bold text-black shadow-[0_2px_10px_-2px_rgba(255,255,255,0.35)]">
            ✦
          </span>
          <span className="font-display text-lg font-bold tracking-tight">atlas</span>
        </a>

        <div className="flex shrink-0 items-center gap-2">
          <a
            href="#loop"
            className="text-muted-foreground hover:text-foreground hidden h-8 items-center rounded-full px-3 text-sm font-medium transition-colors sm:inline-flex"
          >
            The loop
          </a>
          <Link
            href="/login"
            className="text-muted-foreground hover:text-foreground hidden h-8 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors lg:inline-flex"
          >
            <LogIn className="size-3.5" />
            Sign in
          </Link>
          <Link
            href="/signup"
            className="hidden h-8 items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-3 text-sm font-medium text-white/75 transition-colors hover:bg-white/[0.09] hover:text-white md:inline-flex"
          >
            <UserPlus className="size-3.5" />
            Create account
          </Link>
          <Link
            href="/demo"
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-semibold text-black transition-colors hover:bg-white/90"
          >
            <Play className="size-3.5 fill-current" />
            Guest demo
            <ArrowUpRight className="size-4" />
          </Link>
        </div>
      </nav>
    </header>
  );
}
