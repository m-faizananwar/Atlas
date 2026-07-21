"use client";

import { useState } from "react";
import { MessageSquare, MessagesSquare, Network } from "lucide-react";
import { MemoryChat } from "@/components/workspace/memory-chat";
import { MemoryGraph } from "@/components/workspace/memory-graph";
import { MemoryNotes } from "@/components/workspace/memory-notes";
import { cn } from "@/lib/utils";

type Repo = { fullName: string };

/**
 * The three views of Engineering Memory over one repository selection: ask it
 * (chat), see it (graph), and feed it (notes — uploaded team chats). All read
 * and write the same corpus, so an uploaded discussion is immediately
 * searchable by the agent.
 */
export function MemoryWorkbench({ repositories }: { repositories: Repo[] }) {
  const [view, setView] = useState<"chat" | "graph" | "notes">("chat");
  const [repo, setRepo] = useState(repositories[0]?.fullName ?? "");

  if (repositories.length === 0) {
    return <MemoryChat repositories={[]} />;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-white/10 bg-white/[0.02] p-0.5">
          <Tab active={view === "chat"} onClick={() => setView("chat")} icon={MessageSquare} label="Ask" />
          <Tab active={view === "graph"} onClick={() => setView("graph")} icon={Network} label="Graph" />
          <Tab active={view === "notes"} onClick={() => setView("notes")} icon={MessagesSquare} label="Team chats" />
        </div>
        {repositories.length > 1 && (
          <select
            value={repo}
            onChange={(e) => setRepo(e.target.value)}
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

      {view === "chat" ? (
        <MemoryChat repositories={repositories} />
      ) : view === "graph" ? (
        <MemoryGraph repo={repo} />
      ) : (
        <MemoryNotes />
      )}
    </div>
  );
}

function Tab({
  active,
  onClick,
  icon: Icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: typeof Network;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors",
        active ? "bg-primary/[0.12] text-primary" : "text-white/45 hover:text-white/70",
      )}
    >
      <Icon className="size-3.5" /> {label}
    </button>
  );
}
