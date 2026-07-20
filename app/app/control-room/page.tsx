import Link from "next/link";
import { ArrowUpRight, FlaskConical } from "lucide-react";
import { ControlRoom } from "@/components/ControlRoom";
import { requireWorkspaceData } from "@/lib/workspace";

export const dynamic = "force-dynamic";
export const metadata = { title: "Control room · Atlas workspace" };

export default async function WorkspaceControlRoomPage() {
  const data = await requireWorkspaceData("/app/control-room");
  const connected = (data.githubRepositories?.length ?? 0) > 0;

  // The control room runs the seeded incident. Inside a workspace that has no
  // connected repository, showing it unqualified implies the user has a
  // release under supervision when they do not — so say plainly whose data
  // this is before showing any of it.
  return (
    <>
      {!connected && (
        <div className="mx-auto w-full max-w-5xl px-6 pt-6">
          <div className="border-warn/25 bg-warn/[0.05] flex flex-wrap items-center gap-3 rounded-xl border p-4">
            <FlaskConical className="text-warn size-4 shrink-0" />
            <p className="min-w-64 flex-1 text-[13px] leading-relaxed">
              <span className="font-semibold">This is the sandbox scenario, not your service.</span>{" "}
              <span className="text-muted-foreground">
                Nothing is connected to this workspace yet, so the control room is
                running Atlas&apos;s synthetic checkout-service incident. The AI
                reasoning and the test run are real; the telemetry is seeded.
              </span>
            </p>
            <Link
              href="/app/repositories"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-white/12 px-3.5 text-xs font-medium transition-all hover:-translate-y-0.5 hover:bg-white/[0.06]"
            >
              Connect a repository <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
        </div>
      )}
      <ControlRoom workspaceMode identityLabel={data.user.email} />
    </>
  );
}
