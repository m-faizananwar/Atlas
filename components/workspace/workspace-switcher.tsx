"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronsUpDown, FolderGit2, LoaderCircle } from "lucide-react";

type WorkspaceOption = { id: string; name: string; role: string };

export function WorkspaceSwitcher({
  currentId,
  workspaces,
}: {
  currentId: string;
  workspaces: WorkspaceOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const current = workspaces.find((workspace) => workspace.id === currentId) ?? workspaces[0];

  async function choose(workspaceId: string) {
    if (workspaceId === currentId) return setOpen(false);
    setPending(workspaceId);
    const response = await fetch("/api/workspaces/active", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ workspaceId }),
    });
    setPending(null);
    if (response.ok) {
      setOpen(false);
      router.push("/app");
      router.refresh();
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className="flex w-full items-center gap-3 rounded-xl border border-white/9 bg-white/[0.045] px-3 py-2.5 text-left shadow-[inset_0_1px_0_rgba(255,255,255,.05)] transition-colors hover:border-primary/25 hover:bg-white/[0.075]"
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/12 text-primary">
          <FolderGit2 className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-medium text-white/80">{current?.name}</span>
          <span className="block font-mono text-[8px] uppercase tracking-[0.14em] text-white/28">
            repository workspace
          </span>
        </span>
        <ChevronsUpDown className="size-3.5 text-white/25" />
      </button>

      {open && (
        <div role="listbox" className="app-glass-panel absolute right-0 left-0 top-[calc(100%+8px)] z-50 overflow-hidden rounded-xl border border-white/10 p-1.5 shadow-2xl shadow-black/50">
          <p className="px-2.5 py-2 font-mono text-[8px] uppercase tracking-[0.15em] text-white/25">
            Switch repository
          </p>
          {workspaces.map((workspace) => (
            <button
              key={workspace.id}
              type="button"
              role="option"
              aria-selected={workspace.id === currentId}
              onClick={() => choose(workspace.id)}
              disabled={Boolean(pending)}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs text-white/55 transition-colors hover:bg-white/[0.05] hover:text-white disabled:opacity-50"
            >
              <span className="grid size-6 place-items-center rounded-md bg-white/[0.04] text-white/35">
                {pending === workspace.id ? <LoaderCircle className="size-3 animate-spin" /> : <FolderGit2 className="size-3" />}
              </span>
              <span className="min-w-0 flex-1 truncate">{workspace.name}</span>
              {workspace.id === currentId && <Check className="size-3.5 text-primary" />}
            </button>
          ))}
          <a href="/api/github/connect" className="mt-1 flex items-center gap-2 rounded-lg border-t border-white/7 px-2.5 py-2.5 text-[10px] text-primary/80 hover:bg-primary/[0.05]">
            <span className="text-base leading-none">+</span> Attach another repository
          </a>
        </div>
      )}
    </div>
  );
}
