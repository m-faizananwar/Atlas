/**
 * Reject browser requests initiated by another site.
 *
 * Atlas's public demo endpoints can start long-running AI work, so they still
 * need a browser-origin boundary even though they do not require an account.
 * Non-browser clients may omit Origin; authenticated/private routes enforce
 * their session boundary separately.
 *
 * The check compares HOSTS, not full origins, because Atlas runs behind a
 * reverse proxy in production. The proxy terminates TLS and forwards the
 * request to the app over plain HTTP, so `new URL(request.url).origin` is
 * `http://…` while the browser's Origin header is `https://…`. Comparing full
 * origins there rejects every same-site mutation on a scheme mismatch — which
 * broke the deployed demo's own Deploy button. The host is what actually
 * identifies the site; the edge guarantees the scheme.
 */
export function rejectCrossOriginMutation(request: Request): Response | null {
  const origin = request.headers.get("origin");
  if (origin) {
    // The host the request arrived on. Behind a proxy this is the public host
    // via x-forwarded-host; direct, it is the Host header; last resort, the
    // URL the app parsed.
    const expectedHost =
      request.headers.get("x-forwarded-host") ||
      request.headers.get("host") ||
      new URL(request.url).host;

    let originHost: string;
    try {
      originHost = new URL(origin).host;
    } catch {
      return Response.json(
        { ok: false, error: "Cross-origin request rejected." },
        { status: 403 },
      );
    }

    if (originHost !== expectedHost) {
      return Response.json(
        { ok: false, error: "Cross-origin request rejected." },
        { status: 403 },
      );
    }
  }

  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return Response.json(
      { ok: false, error: "Cross-site request rejected." },
      { status: 403 },
    );
  }

  return null;
}
