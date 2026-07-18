import { runRecovery } from "@/lib/scenario";
export async function POST() { void runRecovery(); return Response.json({ ok: true }); }
