"use client";

import { useEffect } from "react";
import Link from "next/link";

/**
 * Route error boundary.
 *
 * A single uncaught throw on any page — a GitHub hiccup, a null a guard missed —
 * would otherwise drop a judge onto Next's raw error screen. This catches it,
 * shows a calm message and a way back, and never leaks a stack trace. `reset`
 * re-renders the segment, so a transient failure recovers with one click.
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Logged for the operator; never shown to the visitor.
    console.error(error);
  }, [error]);

  return (
    <div className="grid min-h-svh place-items-center bg-[#0a0d0d] px-6 text-white">
      <div className="max-w-md text-center">
        <p className="font-mono text-[10px] tracking-[0.2em] text-white/30 uppercase">
          Something interrupted
        </p>
        <h1 className="font-display mt-3 text-2xl font-semibold tracking-tight">
          That didn&apos;t load cleanly.
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-white/45">
          A step hit an error - often a transient GitHub or network blip. Try
          again; it usually clears on the next attempt.
        </p>
        <div className="mt-7 flex items-center justify-center gap-3">
          <button
            onClick={reset}
            className="bg-primary text-primary-foreground inline-flex h-10 items-center rounded-lg px-4 text-xs font-semibold transition-all hover:-translate-y-0.5 hover:brightness-105"
          >
            Try again
          </button>
          <Link
            href="/"
            className="inline-flex h-10 items-center rounded-lg border border-white/10 bg-white/[0.03] px-4 text-xs font-medium text-white/70 transition-all hover:-translate-y-0.5 hover:bg-white/[0.07] hover:text-white"
          >
            Back to start
          </Link>
        </div>
      </div>
    </div>
  );
}
