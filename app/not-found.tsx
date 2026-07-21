import Link from "next/link";

/**
 * Branded 404. A judge who edits a URL or follows a stale link lands here
 * instead of an unstyled Next default, with clear routes to the two things
 * worth seeing.
 */
export default function NotFound() {
  return (
    <div className="grid min-h-svh place-items-center bg-[#0a0d0d] px-6 text-white">
      <div className="max-w-md text-center">
        <p className="font-mono text-[10px] tracking-[0.2em] text-white/30 uppercase">
          404
        </p>
        <h1 className="font-display mt-3 text-2xl font-semibold tracking-tight">
          Nothing lives here.
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-white/45">
          That page doesn&apos;t exist. The whole workflow is one click away.
        </p>
        <div className="mt-7 flex items-center justify-center gap-3">
          <Link
            href="/demo"
            className="bg-primary text-primary-foreground inline-flex h-10 items-center rounded-lg px-4 text-xs font-semibold transition-all hover:-translate-y-0.5 hover:brightness-105"
          >
            Open the sandbox
          </Link>
          <Link
            href="/"
            className="inline-flex h-10 items-center rounded-lg border border-white/10 bg-white/[0.03] px-4 text-xs font-medium text-white/70 transition-all hover:-translate-y-0.5 hover:bg-white/[0.07] hover:text-white"
          >
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
