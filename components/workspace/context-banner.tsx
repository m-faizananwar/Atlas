import Link from "next/link";
import { ArrowUpRight, FlaskConical, Building2 } from "lucide-react";

/**
 * Orientation banner. Atlas has two surfaces that render the same control
 * room, and without this it is not obvious which one you are looking at:
 *
 *   /demo               → public evaluation sandbox, no account
 *   /app/control-room   → the same loop inside a signed-in workspace
 *
 * Every control room states which it is and how to reach the other.
 */
export function ContextBanner({
  surface,
  identityLabel,
}: {
  surface: "sandbox" | "workspace";
  identityLabel?: string;
}) {
  if (surface === "sandbox") {
    return (
      <div className="border-signal/25 bg-signal/[0.06] mb-4 flex flex-wrap items-center gap-3 rounded-lg border px-4 py-2.5">
        <FlaskConical className="text-signal size-4 shrink-0" />
        <p className="text-[13px]">
          <span className="font-semibold">Evaluation sandbox.</span>{" "}
          <span className="text-muted-foreground">
            The complete loop, no account required. Telemetry is synthetic; the
            regression test is executed for real.
          </span>
        </p>
        <Link
          href="/login"
          className="text-muted-foreground hover:text-foreground ml-auto inline-flex items-center gap-1 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase transition-colors"
        >
          Sign in for a workspace <ArrowUpRight className="size-3" />
        </Link>
      </div>
    );
  }

  return (
    <div className="border-border bg-card/60 mb-4 flex flex-wrap items-center gap-3 rounded-lg border px-4 py-2.5">
      <Building2 className="text-muted-foreground size-4 shrink-0" />
      <p className="text-[13px]">
        <span className="font-semibold">Workspace control room.</span>{" "}
        <span className="text-muted-foreground">
          {identityLabel ? `Signed in as ${identityLabel}. ` : ""}
          {/* Previously read "Connected repositories and incident history
              persist here", which asserted the seeded scenario below was the
              user's own data. Repositories do persist; the incident on this
              screen is synthetic and always has been. */}
          Repository connections and workspace settings persist here. The
          incident below is Atlas&apos;s seeded scenario.
        </span>
      </p>
      <Link
        href="/demo"
        className="text-muted-foreground hover:text-foreground ml-auto inline-flex items-center gap-1 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase transition-colors"
      >
        Public sandbox <ArrowUpRight className="size-3" />
      </Link>
    </div>
  );
}
