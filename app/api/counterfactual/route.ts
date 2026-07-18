import { runCounterfactual } from "@/lib/scenario";
export async function POST() { void runCounterfactual(); return Response.json({ ok: true, runId: "timeshift-0719" }); }
