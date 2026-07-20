import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/**
 * The control room is the public sandbox, and only that.
 *
 * It ran the seeded checkout-service scenario inside the authenticated
 * workspace, rendered with the sandbox's own chrome — a different sidebar, a
 * different layout, a synthetic service. Beside a real connected repository
 * that read as the product breaking, not as a demo, because the one screen a
 * user reached from their own workspace showed a system that was not theirs.
 *
 * The scenario still exists; it lives at /demo, where standalone sandbox chrome
 * is the correct context rather than an intrusion. Anything that still points
 * here lands there instead of at a workspace tab that never belonged.
 */
export default function WorkspaceControlRoomRedirect() {
  redirect("/demo");
}
