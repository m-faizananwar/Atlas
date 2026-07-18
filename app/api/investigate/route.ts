import { runInvestigation } from "@/lib/scenario";
export async function POST() { void runInvestigation(); return Response.json({ ok: true, runId: "investigation-0719" }); }
