import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function SiteNav() {
  return (
    <header className="border-border/60 bg-background/80 sticky top-0 z-50 border-b backdrop-blur-xl">
      <nav className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-6">
        <Link href="/" className="flex items-baseline gap-1.5 font-bold tracking-tight">
          <span className="text-signal text-lg leading-none">✦</span>
          <span className="text-[15px]">atlas</span>
          <span className="text-muted-foreground/60 font-mono text-[10px]">/ 0.1</span>
        </Link>
        <div className="text-muted-foreground ml-auto hidden items-center gap-6 text-[13px] sm:flex">
          <a href="#loop" className="hover:text-foreground transition-colors">
            The loop
          </a>
          <a href="#proof" className="hover:text-foreground transition-colors">
            Proof
          </a>
          <a href="#honesty" className="hover:text-foreground transition-colors">
            Honesty
          </a>
          <a
            href="https://github.com/m-faizananwar/Atlas"
            className="hover:text-foreground transition-colors"
          >
            GitHub
          </a>
        </div>
        <Link
          href="/demo"
          className={cn(buttonVariants({ size: "sm" }), "ml-auto sm:ml-0")}
        >
          Open control room →
        </Link>
      </nav>
    </header>
  );
}
