const SAFE_RUN_ID = /^[a-zA-Z0-9_-]{1,80}$/;

export function runIdFromRequest(request: Request) {
  const url = new URL(request.url);
  const candidate = url.searchParams.get("run") ?? request.headers.get("x-atlas-run-id");
  return candidate && SAFE_RUN_ID.test(candidate) ? candidate : "local-default";
}
