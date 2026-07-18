import { resetBus } from "@/lib/bus";
export async function POST() { resetBus(); return Response.json({ ok: true }); }
