"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, Play } from "lucide-react";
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
          "glass-pill relative flex w-full max-w-4xl items-center justify-between gap-6 rounded-full py-2 pr-2 pl-3 transition-all duration-500 sm:w-auto sm:gap-10 sm:pl-4",
          scrolled ? "is-scrolled" : "shadow-none"
        )}
      >
        <a href="#top" className="flex shrink-0 items-center gap-2.5">
          <span className="font-display flex size-7 items-center justify-center rounded-[0.55rem] bg-white text-base font-bold text-black shadow-[0_2px_14px_-2px_rgba(255,255,255,0.45)]">
            ✦
          </span>
          <span className="font-display text-lg font-bold tracking-tight">atlas</span>
        </a>

        {/* One primary action. Sign-in stays a quiet secondary link so the
            evaluation path is never ambiguous. */}
        <div className="flex shrink-0 items-center gap-3">
          <div className="hidden items-center gap-1 lg:flex">
            <a href="#product" className="nav-link inline-flex">Product</a>
            <a href="#workflow" className="nav-link inline-flex">Workflow</a>
            <a href="#proof" className="nav-link inline-flex">Proof</a>
          </div>
          <Link
            href="/login"
            className="nav-link hidden sm:inline-flex"
          >
            Sign in
          </Link>
          <Link
            href="/demo"
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-semibold text-black shadow-[0_0_24px_-10px_rgba(255,255,255,.8)] transition-all hover:bg-[#dfffea] hover:shadow-[0_0_30px_-8px_rgba(134,245,194,.65)]"
          >
            <Play className="size-3.5 fill-current" />
            Run the demo
            <ArrowUpRight className="size-4" />
          </Link>
        </div>
      </nav>
    </header>
  );
}
