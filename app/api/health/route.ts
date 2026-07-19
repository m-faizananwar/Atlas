import { isSupabaseConfigured } from "@/lib/supabase/config";
import { publicRuntimeConfiguration } from "@/lib/runtime";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(
    {
      ok: true,
      service: "atlas",
      identity: isSupabaseConfigured() ? "supabase" : "local",
      storage: publicRuntimeConfiguration().storage,
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
