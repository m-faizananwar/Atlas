/**
 * Reject browser requests initiated by another site.
 *
 * Atlas's public demo endpoints can start long-running AI work, so they still
 * need a browser-origin boundary even though they do not require an account.
 * Non-browser clients may omit Origin; authenticated/private routes enforce
 * their session boundary separately.
 */
export function rejectCrossOriginMutation(request: Request): Response | null {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return Response.json(
      { ok: false, error: "Cross-origin request rejected." },
      { status: 403 },
    );
  }

  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return Response.json(
      { ok: false, error: "Cross-site request rejected." },
      { status: 403 },
    );
  }

  return null;
}
