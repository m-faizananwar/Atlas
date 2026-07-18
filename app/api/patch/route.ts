import { runPatch } from "@/lib/scenario";
export async function POST() { void runPatch(); return Response.json({ ok: true, patchId: "patch-0719" }); }
