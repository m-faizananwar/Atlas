"use client";

import { useEffect, useState } from "react";
import { CircleCheck, CircleDashed, GitPullRequest, Play, ShieldCheck, TriangleAlert } from "lucide-react";
import type { AtlasEvent } from "@/lib/events";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Eyebrow } from "@/components/ui/eyebrow";
import { cn } from "@/lib/utils";

type Repo = {
  fullName: string;
  defaultBranch: string;
  private: boolean;
  archived: boolean;
};

type Inspection = {
  isNode: boolean;
  declaredTestScript: string | null;
  suggestedCommand: string | null;
  hasLockfile: boolean;
  blockers: string[];
  notes: string[];
};

const TEST_COMMANDS = [
  "npm test",
  "npm run test",
  "node --test",
  "npx vitest run",
  "npx jest",
];

/**
 * ProofPatch on a real connected repository. Nothing here is seeded: Atlas
 * clones the repo, runs the project's own test command, and only surfaces a
 * patch if that command failed first and passes after.
 */
export function RepoProofPatch({
  repositories,
  enabled,
}: {
  repositories: Repo[];
  enabled: boolean;
}) {
  const usable = repositories.filter((r) => !r.archived);
  const [repo, setRepo] = useState(usable[0]?.fullName ?? "");
  const [testCommand, setTestCommand] = useState("npm test");
  const [openPr, setOpenPr] = useState(false);
  const [runId, setRunId] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [steps, setSteps] = useState<string[]>([]);
  const [proof, setProof] = useState<string[]>([]);
  const [verdict, setVerdict] = useState<"idle" | "pass" | "fail">("idle");
  const [patch, setPatch] = useState<{ diff: string; files: string[]; pullRequestUrl?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [inspecting, setInspecting] = useState(false);

  useEffect(() => {
    const id = crypto.randomUUID().replaceAll("-", "");
    setRunId(id);
  }, []);

  // Read the repository's own package.json so the operator is not guessing at
  // the test command, and so unsupported projects are named before a run.
  useEffect(() => {
    if (!repo) return;
    let cancelled = false;
    setInspecting(true);
    setInspection(null);
    fetch("/api/repo/inspect", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ fullName: repo }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled || !data?.inspection) return;
        setInspection(data.inspection);
        if (data.inspection.suggestedCommand) setTestCommand(data.inspection.suggestedCommand);
      })
      .catch(() => undefined)
      .finally(() => !cancelled && setInspecting(false));
    return () => {
      cancelled = true;
    };
  }, [repo]);

  useEffect(() => {
    if (!runId) return;
    const stream = new EventSource(`/api/stream?run=${encodeURIComponent(runId)}`);
    stream.onmessage = (message) => {
      const event = JSON.parse(message.data) as AtlasEvent;
      switch (event.type) {
        case "codex.progress":
          setSteps((s) => [...s, String(event.payload.text)]);
          break;
        case "codex.file_change":
          setSteps((s) => [...s, `Edited ${String(event.payload.path)}`]);
          break;
        case "verify.output":
          setProof((p) => [...p, String(event.payload.line)]);
          break;
        case "verify.result":
          setVerdict(event.payload.passed === true ? "pass" : "fail");
          setRunning(false);
          break;
        case "patch.ready":
          setPatch(event.payload as never);
          break;
        case "atlas.voice":
          if ((event.payload as { tone?: string }).tone === "pain") {
            setError(String((event.payload as { message?: string }).message ?? "Run failed"));
          }
          break;
      }
    };
    return () => stream.close();
  }, [runId]);

  if (!enabled) {
    return (
      <Card className="p-6">
        <Eyebrow>ProofPatch on your repository</Eyebrow>
        <h3 className="font-display mt-1.5 text-base font-semibold tracking-tight">
          Isolated runner not attached
        </h3>
        <p className="text-muted-foreground mt-3 text-[13px] leading-relaxed">
          This judge host keeps real repository execution disabled. Run Atlas on
          a trusted development machine with Docker, or attach the dedicated
          ProofPatch worker, to reproduce and repair a connected repository.
          The public incident demo still performs its complete red → green proof.
        </p>
      </Card>
    );
  }

  async function start() {
    if (!runId || !repo) return;
    setRunning(true);
    setSteps([]);
    setProof([]);
    setPatch(null);
    setVerdict("idle");
    setError(null);
    const res = await fetch(`/api/repo/proofpatch?run=${encodeURIComponent(runId)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ fullName: repo, testCommand, openPullRequest: openPr }),
    });
    if (!res.ok) {
      const detail = await res.json().catch(() => ({}));
      setError(detail.error ?? `Request failed (${res.status})`);
      setRunning(false);
    }
  }

  const blocked = Boolean(inspection && (inspection.blockers.length > 0 || !inspection.isNode));

  if (usable.length === 0) {
    return (
      <Card className="p-6">
        <Eyebrow>ProofPatch on your repository</Eyebrow>
        <p className="text-muted-foreground mt-3 text-[13px] leading-relaxed">
          Connect a GitHub repository first. Atlas will clone it, run your test
          command, and only propose a patch if that command fails and then passes.
        </p>
      </Card>
    );
  }

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Eyebrow>ProofPatch on your repository</Eyebrow>
          <h3 className="font-display mt-1.5 text-base font-semibold tracking-tight">
            Prove a fix on real code
          </h3>
        </div>
        <Badge tone="signal">Not a simulation</Badge>
      </div>

      <p className="text-muted-foreground mt-3 text-[13px] leading-relaxed">
        Atlas clones the repository into a disposable container, runs your test
        command, and requires it to <span className="text-fail">fail</span> first.
        Codex then repairs the source — never the tests — and the same command must{" "}
        <span className="text-ok">pass</span> before anything is offered to you.
      </p>

      {/* What this needs, stated before a run rather than as an error after one. */}
      <div className="border-border bg-background/60 mt-5 rounded-lg border p-4">
        <Eyebrow>What ProofPatch needs</Eyebrow>
        <ul className="mt-3 space-y-2">
          <Requirement
            met={Boolean(inspection?.isNode)}
            pending={inspecting}
            label="A Node.js project"
            detail="package.json at the repository root. Python, Go, and Rust are not supported yet."
          />
          <Requirement
            met={Boolean(inspection?.declaredTestScript)}
            pending={inspecting}
            label="A test command Atlas can run"
            detail={
              inspection?.declaredTestScript
                ? `Detected: ${inspection.declaredTestScript}`
                : "Read from your package.json \"test\" script."
            }
          />
          <Requirement
            met={null}
            pending={false}
            label="A test that is currently failing"
            detail="Atlas reproduces a real failure. If everything already passes it stops rather than inventing work."
          />
          <Requirement
            met={Boolean(inspection && inspection.blockers.length === 0)}
            pending={inspecting}
            label="Nothing blocking"
            detail={inspection?.blockers[0] ?? "No blocking issues found."}
          />
        </ul>

        {inspection?.notes.map((note) => (
          <p key={note} className="text-muted-foreground mt-3 font-mono text-[10px] leading-relaxed">
            note · {note}
          </p>
        ))}
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <label className="block">
          <Eyebrow className="mb-1.5">Repository</Eyebrow>
          <select
            value={repo}
            onChange={(e) => setRepo(e.target.value)}
            disabled={running}
            className="border-border bg-background h-9 w-full rounded-md border px-2 text-[13px]"
          >
            {usable.map((r) => (
              <option key={r.fullName} value={r.fullName}>
                {r.fullName}
                {r.private ? " (private)" : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <Eyebrow className="mb-1.5">Test command</Eyebrow>
          <select
            value={testCommand}
            onChange={(e) => setTestCommand(e.target.value)}
            disabled={running}
            className="border-border bg-background h-9 w-full rounded-md border px-2 font-mono text-[12px]"
          >
            {TEST_COMMANDS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="mt-4 flex items-center gap-2 text-[13px]">
        <input
          type="checkbox"
          checked={openPr}
          onChange={(e) => setOpenPr(e.target.checked)}
          disabled={running}
          className="size-4"
        />
        <GitPullRequest className="size-4 shrink-0" />
        Open a pull request if — and only if — the proof passes
      </label>

      <Button
        className="mt-5"
        onClick={start}
        disabled={running || !repo || inspecting || blocked}
      >
        {running ? "Running…" : <><Play className="size-4" /> Run ProofPatch</>}
      </Button>

      {error && (
        <div className="border-fail/30 bg-fail/[0.06] mt-5 flex items-start gap-2.5 rounded-lg border p-4">
          <TriangleAlert className="text-fail mt-0.5 size-4 shrink-0" />
          <p className="text-[13px] leading-relaxed">{error}</p>
        </div>
      )}

      {steps.length > 0 && (
        <div className="mt-5 space-y-1.5">
          {steps.map((s, i) => (
            <p key={`${s}-${i}`} className="text-muted-foreground font-mono text-[11px]">
              <span className="text-signal">›</span> {s}
            </p>
          ))}
        </div>
      )}

      {proof.length > 0 && (
        <div className="border-border bg-background/80 mt-4 rounded-lg border p-4">
          <Eyebrow>Proof</Eyebrow>
          <div className="mt-2 space-y-1.5">
            {proof.map((line, i) => (
              <p
                key={`${line}-${i}`}
                className={cn(
                  "font-mono text-[11px] leading-relaxed",
                  line.startsWith("×") ? "text-fail" : line.startsWith("✓") ? "text-ok" : "text-warn",
                )}
              >
                {line}
              </p>
            ))}
          </div>
          {verdict === "pass" && (
            <p className="text-ok mt-3 flex items-center gap-2 font-mono text-[11px] font-semibold">
              <ShieldCheck className="size-4" /> Red → green proved on real code
            </p>
          )}
        </div>
      )}

      {patch && (
        <div className="mt-4">
          <Eyebrow>Patch · {patch.files.join(", ")}</Eyebrow>
          <pre className="border-border bg-background/80 mt-2 max-h-72 overflow-auto rounded-lg border p-4 font-mono text-[11px] leading-relaxed">
            {patch.diff}
          </pre>
          {patch.pullRequestUrl && (
            <a
              href={patch.pullRequestUrl}
              className="text-signal mt-3 inline-flex items-center gap-1.5 font-mono text-[11px]"
            >
              <GitPullRequest className="size-3.5" /> View the pull request
            </a>
          )}
        </div>
      )}
    </Card>
  );
}

/** One line of the pre-run readiness checklist. `met: null` = cannot be known ahead of time. */
function Requirement({
  met,
  pending,
  label,
  detail,
}: {
  met: boolean | null;
  pending: boolean;
  label: string;
  detail: string;
}) {
  const Icon = met === true ? CircleCheck : met === false ? TriangleAlert : CircleDashed;
  return (
    <li className="flex items-start gap-2.5">
      <Icon
        className={cn(
          "mt-0.5 size-4 shrink-0",
          pending && "text-muted-foreground animate-pulse",
          !pending && met === true && "text-ok",
          !pending && met === false && "text-fail",
          !pending && met === null && "text-muted-foreground",
        )}
      />
      <div className="min-w-0">
        <p className="text-[13px] font-medium">{label}</p>
        <p className="text-muted-foreground text-xs leading-relaxed">{detail}</p>
      </div>
    </li>
  );
}
