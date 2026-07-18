import { history, subscribe } from "@/lib/bus";
import { runIdFromRequest } from "@/lib/run";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const runId = runIdFromRequest(request);
  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | undefined;
  const stream = new ReadableStream({
    start(controller) {
      const send = (event: unknown) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      history(runId).forEach(send);
      unsubscribe = subscribe(runId, send);
      controller.enqueue(encoder.encode(": atlas stream connected\n\n"));
    },
    cancel() { unsubscribe?.(); },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" } });
}
