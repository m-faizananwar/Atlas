import Link from "next/link";
import { ArrowUpRight, FlaskConical } from "lucide-react";
import { ControlRoom } from "@/components/ControlRoom";
import { requireWorkspaceData } from "@/lib/workspace";

export const dynamic = "force-dynamic";
export const metadata = { title: "Control room · Atlas workspace" };

export default async function WorkspaceControlRoomPage() {
  const data = await requireWorkspaceData("/app/control-room");
  const connected = (data.githubRepositories?.length ?? 0) > 0;

  // The control room always runs the seeded checkout-service incident. It does
  // not read the connected repository, and there is no variant of this page
  // that shows the user's own telemetry.
  //
  // This warning used to be gated on `!connected`, which inverted the risk: a
  // user who had connected nothing was told the truth, while a user who had
  // connected a real repository — and therefore every reason to read
  // "checkout-service · 842ms · INC-2026-0719" as their own system — had the
  // warning taken away. The disclosure is now unconditional and names the
  // repositories that are NOT being supervised, so the boundary is explicit.
  const names = (data.githubRepositories ?? []).map((repository) => repository.fullName);
  const others = Math.max(0, names.length - 2);
  return (
    <>
      <div className="mx-auto w-full max-w-5xl px-6 pt-6">
        <div className="border-warn/25 bg-warn/[0.05] flex flex-wrap items-center gap-3 rounded-xl border p-4">
          <FlaskConical className="text-warn size-4 shrink-0" />
          <p className="min-w-64 flex-1 text-[13px] leading-relaxed">
            <span className="font-semibold">This is the sandbox scenario, not your service.</span>{" "}
            <span className="text-muted-foreground">
              The control room runs Atlas&apos;s synthetic checkout-service
              incident. The AI reasoning and the test run are real; the service,
              the telemetry, and the incident are seeded.{" "}
              {connected
                ? `Nothing here reflects ${names.slice(0, 2).join(" or ")}${others > 0 ? ` or your ${others} other connected ${others === 1 ? "repository" : "repositories"}` : ""}.`
                : "Nothing is connected to this workspace yet."}
            </span>
          </p>
          {!connected && (
            <Link
              href="/app/repositories"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-white/12 px-3.5 text-xs font-medium transition-all hover:-translate-y-0.5 hover:bg-white/[0.06]"
            >
              Connect a repository <ArrowUpRight className="size-3.5" />
            </Link>
          )}
        </div>
      </div>
      <ControlRoom workspaceMode identityLabel={data.user.email} />
    </>
  );
}
