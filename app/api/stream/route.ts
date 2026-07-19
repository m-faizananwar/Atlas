import { history, subscribe } from "@/lib/bus";
import { missingRunIdResponse, runIdFromRequest } from "@/lib/run";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const runId = runIdFromRequest(request);
  if (!runId) return missingRunIdResponse();
  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | undefined;
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  const stream = new ReadableStream({
    start(controller) {
      const send = (event: unknown) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      history(runId).forEach(send);
      unsubscribe = subscribe(runId, send);
      controller.enqueue(encoder.encode(": atlas stream connected\n\n"));
      heartbeat = setInterval(() => controller.enqueue(encoder.encode(": heartbeat\n\n")), 15_000);
    },
    cancel() { unsubscribe?.(); if (heartbeat) clearInterval(heartbeat); },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" } });
}
