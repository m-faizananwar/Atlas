import { publicRuntimeConfiguration } from "@/lib/runtime";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(publicRuntimeConfiguration(), {
    headers: { "Cache-Control": "no-store" },
  });
}
