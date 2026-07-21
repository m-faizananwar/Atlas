"use client";

import { useEffect, useState } from "react";
import { Loader2, Network } from "lucide-react";

type GraphNode = {
  id: string;
  type: "commit" | "pull" | "incident" | "repair";
  label: string;
  sub: string | null;
  tone: "neutral" | "ok" | "fail" | "primary";
  url: string | null;
};
type GraphEdge = { from: string; to: string; kind: string };
type Graph = { nodes: GraphNode[]; edges: GraphEdge[]; empty: boolean };

const TONE: Record<GraphNode["tone"], { fill: string; stroke: string; text: string }> = {
  neutral: { fill: "#141a1a", stroke: "rgba(255,255,255,0.14)", text: "rgba(255,255,255,0.72)" },
  ok: { fill: "rgba(52,211,153,0.10)", stroke: "rgba(52,211,153,0.4)", text: "#6ee7b7" },
  fail: { fill: "rgba(248,113,113,0.10)", stroke: "rgba(248,113,113,0.4)", text: "#fca5a5" },
  primary: { fill: "rgba(94,234,212,0.10)", stroke: "rgba(94,234,212,0.4)", text: "#5eead4" },
};

// One column per node type — the graph's meaning is the flow across kinds:
// an incident points back at the commit that failed; a repair points at the
// pull request that fixed it.
const COLUMNS: GraphNode["type"][] = ["incident", "commit", "pull", "repair"];
const COL_LABEL: Record<GraphNode["type"], string> = {
  incident: "Incidents",
  commit: "Commits",
  pull: "Pull requests",
  repair: "Repairs",
};

const NODE_W = 190;
const NODE_H = 52;
const COL_GAP = 250;
const ROW_GAP = 68;
const PAD_X = 30;
const PAD_Y = 56;

export function MemoryGraph({ repo }: { repo: string }) {
  const [graph, setGraph] = useState<Graph | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setGraph(null);
    setError(null);
    fetch(`/api/memory/graph?repo=${encodeURIComponent(repo)}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (data.ok) setGraph({ nodes: data.nodes, edges: data.edges, empty: data.empty });
        else setError(data.error || "Could not build the graph.");
      })
      .catch(() => !cancelled && setError("Could not reach Atlas."));
    return () => {
      cancelled = true;
    };
  }, [repo]);

  if (error) {
    return <Frame><p className="py-10 text-center text-sm text-white/45">{error}</p></Frame>;
  }
  if (!graph) {
    return (
      <Frame>
        <p className="flex items-center justify-center gap-2 py-10 text-sm text-white/45">
          <Loader2 className="size-4 animate-spin" /> Building the graph…
        </p>
      </Frame>
    );
  }
  if (graph.empty) {
    return (
      <Frame>
        <p className="py-10 text-center text-sm text-white/45">
          No commits, pull requests, incidents, or repairs to graph yet.
        </p>
      </Frame>
    );
  }

  // Lay out nodes in typed columns, each stacked vertically in graph order.
  const perColumn = new Map<GraphNode["type"], GraphNode[]>();
  COLUMNS.forEach((t) => perColumn.set(t, []));
  graph.nodes.forEach((n) => perColumn.get(n.type)?.push(n));

  const pos = new Map<string, { x: number; y: number }>();
  COLUMNS.forEach((type, col) => {
    const list = perColumn.get(type) ?? [];
    list.forEach((n, row) => {
      pos.set(n.id, { x: PAD_X + col * COL_GAP, y: PAD_Y + row * ROW_GAP });
    });
  });

  const maxRows = Math.max(1, ...COLUMNS.map((t) => perColumn.get(t)?.length ?? 0));
  const width = PAD_X * 2 + (COLUMNS.length - 1) * COL_GAP + NODE_W;
  const height = PAD_Y + maxRows * ROW_GAP + 10;

  return (
    <Frame>
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          height={height}
          className="max-w-full"
          role="img"
          aria-label="Engineering graph"
        >
          {/* Column headers */}
          {COLUMNS.map((type, col) => (
            <text
              key={type}
              x={PAD_X + col * COL_GAP + NODE_W / 2}
              y={26}
              textAnchor="middle"
              className="fill-white/30"
              style={{ fontSize: 10, fontFamily: "monospace", letterSpacing: 1, textTransform: "uppercase" }}
            >
              {COL_LABEL[type]}
            </text>
          ))}

          {/* Edges first, under the nodes */}
          {graph.edges.map((edge, i) => {
            const a = pos.get(edge.from);
            const b = pos.get(edge.to);
            if (!a || !b) return null;
            const x1 = a.x + NODE_W;
            const y1 = a.y + NODE_H / 2;
            const x2 = b.x;
            const y2 = b.y + NODE_H / 2;
            const mid = (x1 + x2) / 2;
            return (
              <path
                key={i}
                d={`M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`}
                fill="none"
                stroke="rgba(94,234,212,0.28)"
                strokeWidth={1.5}
              />
            );
          })}

          {/* Nodes */}
          {graph.nodes.map((n) => {
            const p = pos.get(n.id);
            if (!p) return null;
            const tone = TONE[n.tone];
            return (
              <g key={n.id} transform={`translate(${p.x} ${p.y})`}>
                <rect
                  width={NODE_W}
                  height={NODE_H}
                  rx={9}
                  fill={tone.fill}
                  stroke={tone.stroke}
                  strokeWidth={1}
                />
                <text x={11} y={20} style={{ fontSize: 11, fontFamily: "monospace", fill: tone.text }}>
                  {n.label.slice(0, 24)}
                  {n.label.length > 24 ? "…" : ""}
                </text>
                <text x={11} y={37} style={{ fontSize: 10, fill: "rgba(255,255,255,0.4)" }}>
                  {(n.sub ?? "").slice(0, 26)}
                  {(n.sub ?? "").length > 26 ? "…" : ""}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </Frame>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#101414]">
      <div className="flex items-center gap-2.5 border-b border-white/8 px-5 py-4">
        <span className="bg-primary/10 text-primary grid size-8 place-items-center rounded-lg">
          <Network className="size-4" />
        </span>
        <div>
          <p className="font-mono text-[9px] tracking-wider text-white/30 uppercase">Engineering graph</p>
          <h2 className="font-display text-sm font-semibold">Commits, pull requests, incidents, repairs</h2>
        </div>
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}
