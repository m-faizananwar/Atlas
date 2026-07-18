import * as React from "react";
import { cn } from "@/lib/utils";

export function Eyebrow({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      className={cn(
        "text-muted-foreground font-mono text-[10px] tracking-[0.14em] uppercase",
        className
      )}
      {...props}
    />
  );
}

export function Dot({
  tone = "signal",
  className,
}: {
  tone?: "signal" | "warn" | "fail" | "ok" | "neutral";
  className?: string;
}) {
  const tones = {
    signal: "bg-signal shadow-[0_0_0_4px] shadow-signal/20",
    warn: "bg-warn shadow-[0_0_0_4px] shadow-warn/20",
    fail: "bg-fail shadow-[0_0_0_4px] shadow-fail/20",
    ok: "bg-ok shadow-[0_0_0_4px] shadow-ok/20",
    neutral: "bg-muted-foreground/50",
  };
  return (
    <span
      className={cn("inline-block size-[7px] shrink-0 rounded-full", tones[tone], className)}
    />
  );
}
