"use client";

import { useState } from "react";
import { MessageSquare, Network } from "lucide-react";
import { MemoryChat } from "@/components/workspace/memory-chat";
import { MemoryGraph } from "@/components/workspace/memory-graph";
import { cn } from "@/lib/utils";

type Repo = { fullName: string };

/**
 * The two views of Engineering Memory over one repository selection: ask it
 * (chat) and see it (graph). Both read the same real commits, pull requests,
 * incidents, and repairs — a tab switch, not two disconnected features.
 */
export function MemoryWorkbench({ repositories }: { repositories: Repo[] }) {
  const [view, setView] = useState<"chat" | "graph">("chat");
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
      ) : (
        <MemoryGraph repo={repo} />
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
