import { runDeployment } from "@/lib/scenario";
export async function POST() { void runDeployment(); return Response.json({ ok: true, deployId: "dep-0719" }); }
