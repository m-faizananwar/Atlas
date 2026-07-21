"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, BrainCircuit, Loader2, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

type Repo = { fullName: string };
type Turn = {
  role: "you" | "atlas";
  text: string;
  citations?: string[];
  pending?: boolean;
};

const SUGGESTIONS = [
  "What changed recently, and who changed it?",
  "Have we had a deployment fail before, and how was it fixed?",
  "Summarize the open pull requests.",
];

/** Inline markdown — **bold** and `code` — into safe JSX (no HTML injection). */
function renderInline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = pattern.exec(text))) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    const token = match[0];
    if (token.startsWith("**")) {
      parts.push(
        <strong key={key++} className="font-semibold text-white/90">
          {token.slice(2, -2)}
        </strong>,
      );
    } else {
      parts.push(
        <code
          key={key++}
          className="text-primary/90 rounded bg-white/[0.06] px-1 py-0.5 font-mono text-[11px]"
        >
          {token.slice(1, -1)}
        </code>,
      );
    }
    last = match.index + token.length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

/**
 * A small, dependency-free markdown renderer for the agent's answers.
 *
 * The Memory agent replies in markdown — headers, bullet lists, bold entities,
 * inline `code`. Rendered as plain text it read as a wall of literal asterisks
 * and backticks; this turns it into the organized, scannable answer the agent
 * intended. It handles only what the agent produces (headers, bullet and
 * numbered lists, bold, inline code, paragraphs) and never injects HTML.
 */
function RichText({ text }: { text: string }) {
  const blocks: React.ReactNode[] = [];
  let list: string[] = [];
  const flushList = (key: string) => {
    if (!list.length) return;
    const items = list;
    list = [];
    blocks.push(
      <ul key={`ul-${key}`} className="list-disc space-y-1 pl-4">
        {items.map((item, i) => (
          <li key={i}>{renderInline(item)}</li>
        ))}
      </ul>,
    );
  };

  text.split("\n").forEach((raw, i) => {
    const line = raw.trim();
    const bullet = /^[-*]\s+(.*)/.exec(line) ?? /^\d+\.\s+(.*)/.exec(line);
    if (bullet) {
      list.push(bullet[1]);
      return;
    }
    flushList(String(i));
    if (line === "") return;
    const header = /^#{1,4}\s+(.*)/.exec(line);
    if (header) {
      blocks.push(
        <p key={i} className="font-display font-semibold text-white/90">
          {renderInline(header[1])}
        </p>,
      );
      return;
    }
    blocks.push(<p key={i}>{renderInline(line)}</p>);
  });
  flushList("end");

  return <div className="space-y-2 leading-relaxed">{blocks}</div>;
}

/**
 * Chat with Engineering Memory.
 *
 * This is what makes the pillar a memory rather than a list: you ask, and the
 * agent answers from real commits, pull requests, files, and the incidents and
 * repairs the workspace has recorded — citing each. Nothing here is seeded; a
 * repository with no connection cannot be asked about.
 */
export function MemoryChat({ repositories }: { repositories: Repo[] }) {
  const [repo, setRepo] = useState(repositories[0]?.fullName ?? "");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Keep the conversation across sidebar navigation. The turns live only in
  // this component, so without persistence, leaving the Memory tab and coming
  // back drops the whole thread. Settled turns are mirrored to sessionStorage
  // and restored on mount; a pending turn is skipped so an answer that was
  // still in flight does not restore as a stuck spinner.
  const hydrated = useRef(false);
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem("atlas-memory-turns");
      if (raw) setTurns(JSON.parse(raw) as Turn[]);
    } catch {
      // ignore unreadable/absent storage
    }
    hydrated.current = true;
  }, []);
  useEffect(() => {
    if (!hydrated.current) return;
    const settled = turns.filter((t) => !t.pending);
    if (settled.length === 0) return;
    try {
      window.sessionStorage.setItem("atlas-memory-turns", JSON.stringify(settled));
    } catch {
      // ignore storage failures
    }
  }, [turns]);

  if (repositories.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/10 px-6 py-10 text-center">
        <BrainCircuit className="mx-auto size-5 text-white/20" />
        <p className="mt-4 text-sm text-white/55">Connect a repository to ask.</p>
        <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-white/35">
          Engineering Memory answers from a repository&apos;s real commits, pull
          requests, files, and recorded incidents. It needs one connected to
          have something to remember.
        </p>
      </div>
    );
  }

  async function ask(question: string) {
    const q = question.trim();
    if (!q || busy) return;
    setInput("");
    setBusy(true);
    setTurns((prev) => [
      ...prev,
      { role: "you", text: q },
      { role: "atlas", text: "", pending: true },
    ]);
    // Let the pending turn paint before the request resolves.
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ top: 1e9, behavior: "smooth" }));

    try {
      const res = await fetch("/api/memory/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ fullName: repo, question: q }),
      });
      const data = await res.json();
      setTurns((prev) => {
        const next = [...prev];
        next[next.length - 1] = res.ok
          ? { role: "atlas", text: data.answer, citations: data.citations }
          : { role: "atlas", text: data.error || "Something went wrong." };
        return next;
      });
    } catch {
      setTurns((prev) => {
        const next = [...prev];
        next[next.length - 1] = { role: "atlas", text: "Could not reach Atlas." };
        return next;
      });
    } finally {
      setBusy(false);
      requestAnimationFrame(() => scrollRef.current?.scrollTo({ top: 1e9, behavior: "smooth" }));
    }
  }

  return (
    <div className="flex min-h-[26rem] flex-col rounded-2xl border border-white/10 bg-[#101414]">
      <div className="flex items-center justify-between border-b border-white/8 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="bg-primary/10 text-primary grid size-8 place-items-center rounded-lg">
            <Sparkles className="size-4" />
          </span>
          <div>
            <p className="font-mono text-[9px] tracking-wider text-white/30 uppercase">
              Ask engineering memory
            </p>
            <h2 className="font-display text-sm font-semibold">Grounded in your repository</h2>
          </div>
        </div>
        {repositories.length > 1 && (
          <select
            value={repo}
            onChange={(e) => setRepo(e.target.value)}
            disabled={busy}
            className="border-border bg-background h-8 rounded-md border px-2 text-xs"
          >
            {repositories.map((r) => (
              <option key={r.fullName} value={r.fullName}>
                {r.fullName}
              </option>
            ))}
          </select>
        )}
      </div>

      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
        {turns.length === 0 ? (
          <div className="py-6 text-center">
            <p className="text-sm text-white/45">
              Ask about commits, pull requests, files, or past incidents.
            </p>
            <div className="mt-5 flex flex-col items-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => ask(s)}
                  className="rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1.5 text-xs text-white/60 transition-colors hover:bg-white/[0.07] hover:text-white"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          turns.map((turn, i) => (
            <div key={i} className={cn("flex", turn.role === "you" ? "justify-end" : "justify-start")}>
              <div
                className={cn(
                  "max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
                  turn.role === "you"
                    ? "bg-primary/[0.12] text-white/90"
                    : "border border-white/8 bg-white/[0.02] text-white/75",
                )}
              >
                {turn.pending ? (
                  <span className="flex items-center gap-2 text-white/45">
                    <Loader2 className="size-3.5 animate-spin" /> Reading the repository…
                  </span>
                ) : (
                  <>
                    {turn.role === "atlas" ? (
                      <RichText text={turn.text} />
                    ) : (
                      <p className="whitespace-pre-wrap">{turn.text}</p>
                    )}
                    {turn.citations && turn.citations.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5 border-t border-white/8 pt-2.5">
                        {turn.citations.slice(0, 10).map((c) => (
                          <span
                            key={c}
                            className="max-w-full truncate rounded border border-white/8 bg-white/[0.03] px-1.5 py-0.5 font-mono text-[9px] text-white/40"
                          >
                            {c}
                          </span>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(input);
        }}
        className="flex items-center gap-2 border-t border-white/8 p-3"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={busy}
          placeholder="Ask about this repository…"
          className="border-border bg-background h-10 flex-1 rounded-lg border px-3 text-sm outline-none focus:border-white/25"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          className="bg-primary text-primary-foreground grid size-10 shrink-0 place-items-center rounded-lg transition-all hover:brightness-105 disabled:opacity-40"
          aria-label="Ask"
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : <ArrowUp className="size-4" />}
        </button>
      </form>
    </div>
  );
}
