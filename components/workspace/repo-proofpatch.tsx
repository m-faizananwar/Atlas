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
  stackId: string | null;
  stackLabel: string | null;
  declaredTestScript: string | null;
  suggestedCommand: string | null;
  availableCommands: string[];
  customImages: { id: string; label: string; image: string }[];
  supportsCustom: boolean;
  hasLockfile: boolean;
  blockers: string[];
  notes: string[];
};

/** Shown only until a stack is detected; the real list comes from inspection. */
const FALLBACK_COMMANDS = ["npm test", "pytest -q", "go test ./...", "cargo test"];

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
  // The demo repository has a verified, hermetic red→green target. Default the
  // form to it so the primary action just works, instead of defaulting to
  // production + npm test, which has no fixable failure and only ever produces
  // "no changes". A different repository keeps the ordinary defaults.
  const DEMO_REPO = "m-faizananwar/Flowra";
  const DEMO_BRANCH = "atlas-demo/failing-engine";
  const DEMO_COMMAND = "pnpm --filter @flowra/engine build";
  const firstIsDemo = usable[0]?.fullName === DEMO_REPO;
  const [repo, setRepo] = useState(usable[0]?.fullName ?? "");
  const [branch, setBranch] = useState(
    firstIsDemo ? DEMO_BRANCH : (usable[0]?.defaultBranch ?? ""),
  );
  const [testCommand, setTestCommand] = useState(firstIsDemo ? DEMO_COMMAND : "npm test");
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
  const [customCommand, setCustomCommand] = useState("");
  const [customImageId, setCustomImageId] = useState("generic");
  const [agenticSetup, setAgenticSetup] = useState(false);
  const [prUrl, setPrUrl] = useState("");

  useEffect(() => {
    const id = crypto.randomUUID().replaceAll("-", "");
    setRunId(id);
  }, []);

  // Pre-select the repository (and branch, if supplied) when arrived at from a
  // failed deployment or an incident, so "Repair" lands here ready to run
  // rather than on a form the operator has to fill from memory. Reading it from
  // the URL avoids threading a client router through the whole panel.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const wantRepo = params.get("repo");
    const wantBranch = params.get("branch");
    const match = usable.find((r) => r.fullName === wantRepo);
    if (match) {
      setRepo(match.fullName);
      setBranch(wantBranch || match.defaultBranch);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
        // Do not overwrite the demo repository's verified target with the
        // repo's own suggested command (turbo test), which is exactly the
        // config that fails to produce a fixable change.
        if (data.inspection.suggestedCommand && repo !== DEMO_REPO) {
          setTestCommand(data.inspection.suggestedCommand);
        }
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
        case "patch.pr":
          setPrUrl(String((event.payload as { url?: string }).url ?? ""));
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
    setPrUrl("");
    setError(null);
    const res = await fetch(`/api/repo/proofpatch?run=${encodeURIComponent(runId)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        fullName: repo,
        branch: branch.trim() || undefined,
        testCommand: usingCustom ? customCommand : testCommand,
        runnerImageId: usingCustom ? customImageId : undefined,
        agenticSetup,
        openPullRequest: openPr,
      }),
    });
    if (!res.ok) {
      const detail = await res.json().catch(() => ({}));
      setError(detail.error ?? `Request failed (${res.status})`);
      setRunning(false);
    }
  }

  // No detected stack → the operator supplies the command themselves.
  const usingCustom = Boolean(inspection && !inspection.stackId);
  const blocked = Boolean(
    inspection &&
      (inspection.blockers.length > 0 || (usingCustom && !agenticSetup && !customCommand.trim())),
  );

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
    <Card id="proofpatch" className="scroll-mt-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Eyebrow>ProofPatch on your repository</Eyebrow>
          <h3 className="font-display mt-1.5 text-base font-semibold tracking-tight">
            Prove a fix on real code
          </h3>
        </div>
        <Badge tone="signal">Not a simulation</Badge>
      </div>

      {/* One-click verified target. The reliable way to see a real red→green
          proof is a branch with a genuine, self-contained, secrets-free
          failure and the command that catches it. Typing that from memory is
          where runs went wrong; this fills it. Shown only for the repository
          the demo branch exists on. */}
      {repo === "m-faizananwar/Flowra" && (
        <button
          type="button"
          disabled={running}
          onClick={() => {
            setBranch("atlas-demo/failing-engine");
            setTestCommand("pnpm --filter @flowra/engine build");
            setAgenticSetup(false);
            setOpenPr(true);
          }}
          className="border-primary/25 bg-primary/[0.07] text-primary mt-4 inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors hover:bg-primary/[0.12]"
        >
          <Play className="size-3.5" /> Load the verified demo target
        </button>
      )}

      <p className="text-muted-foreground mt-3 text-[13px] leading-relaxed">
        Atlas clones the repository into a disposable container for its language, runs your test
        command, and requires it to <span className="text-fail">fail</span> first.
        Codex then repairs the source — never the tests — and the same command must{" "}
        <span className="text-ok">pass</span> before anything is offered to you.
      </p>

      {/* What this needs, stated before a run rather than as an error after one. */}
      <div className="border-border bg-background/60 mt-5 rounded-lg border p-4">
        <Eyebrow>What ProofPatch needs</Eyebrow>
        <ul className="mt-3 space-y-2">
          <Requirement
            met={inspection ? (inspection.stackId ? true : null) : false}
            pending={inspecting}
            label="A project Atlas can run"
            detail={
              inspection?.stackLabel
                ? `Detected ${inspection.stackLabel}.`
                : inspection
                  ? "No known project file — supply the test command below and Atlas will still run it."
                  : "17 stacks detected automatically; anything else runs with your own command."
            }
          />
          <Requirement
            met={Boolean(inspection?.suggestedCommand) || Boolean(customCommand.trim())}
            pending={inspecting}
            label="A test command Atlas can run"
            detail={
              inspection?.declaredTestScript
                ? `Declared by the project: ${inspection.declaredTestScript}`
                : inspection?.suggestedCommand
                  ? `Using the ${inspection.stackLabel} convention: ${inspection.suggestedCommand}`
                  : "Read from the project, or the stack's conventional command."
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
            onChange={(e) => {
              const value = e.target.value;
              setRepo(value);
              // Selecting the demo repo re-loads its verified target; any other
              // repo resets to its own default branch.
              if (value === DEMO_REPO) {
                setBranch(DEMO_BRANCH);
                setTestCommand(DEMO_COMMAND);
                setAgenticSetup(false);
              } else {
                const next = usable.find((r) => r.fullName === value);
                if (next) setBranch(next.defaultBranch);
              }
            }}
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
          <Eyebrow className="mb-1.5">Branch</Eyebrow>
          <input
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
            disabled={running}
            spellCheck={false}
            placeholder="production"
            className="border-border bg-background h-9 w-full rounded-md border px-2 font-mono text-[13px]"
          />
          {/* A failed deploy usually happened on a feature branch. ProofPatch
              reproduces and fixes the failure on this branch, and PRs the fix
              back into it — not into the default branch. */}
          <span className="mt-1 block text-[10px] text-white/35">
            The branch to reproduce, repair, and open the PR against.
          </span>
        </label>
        {usingCustom ? (
          <label className="block">
            <Eyebrow className="mb-1.5">Test command</Eyebrow>
            <input
              value={customCommand}
              onChange={(e) => setCustomCommand(e.target.value)}
              disabled={running}
              placeholder="e.g. make test"
              spellCheck={false}
              className="border-border bg-background h-9 w-full rounded-md border px-2 font-mono text-[12px]"
            />
          </label>
        ) : (
          <label className="block">
            <Eyebrow className="mb-1.5">Test command</Eyebrow>
            {/* Free text with suggestions, not a locked dropdown. A detected
                stack still only knows a handful of conventional commands; the
                command that actually reproduces a given failure — `pnpm build`,
                a workspace-filtered build, a specific script — is often none of
                them, and a dropdown made those impossible to enter. */}
            <input
              value={testCommand}
              onChange={(e) => setTestCommand(e.target.value)}
              disabled={running}
              list="proofpatch-command-suggestions"
              spellCheck={false}
              placeholder="e.g. pnpm build"
              className="border-border bg-background h-9 w-full rounded-md border px-2 font-mono text-[12px]"
            />
            <datalist id="proofpatch-command-suggestions">
              {(inspection?.availableCommands?.length ? inspection.availableCommands : FALLBACK_COMMANDS).map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
        )}
      </div>

      {usingCustom && (
        <label className="mt-3 block">
          <Eyebrow className="mb-1.5">Runner image</Eyebrow>
          <select
            value={customImageId}
            onChange={(e) => setCustomImageId(e.target.value)}
            disabled={running}
            className="border-border bg-background h-9 w-full rounded-md border px-2 text-[13px] sm:w-1/2"
          >
            {(inspection?.customImages ?? []).map((img) => (
              <option key={img.id} value={img.id}>
                {img.label} — {img.image}
              </option>
            ))}
          </select>
          <p className="text-muted-foreground mt-2 text-xs leading-relaxed">
            Your command runs in this image inside the same locked-down container as
            every other stack: no network during the test, no Atlas secrets, cpu and
            memory capped, destroyed afterwards.
          </p>
        </label>
      )}

      <label className="border-signal/25 bg-signal/[0.04] mt-4 flex items-start gap-2.5 rounded-lg border p-3 text-[13px]">
        <input
          type="checkbox"
          checked={agenticSetup}
          onChange={(e) => setAgenticSetup(e.target.checked)}
          disabled={running}
          className="mt-0.5 size-4"
        />
        <span>
          <span className="font-medium">Let Codex configure the environment</span>
          <span className="text-muted-foreground block text-xs leading-relaxed">
            Codex inspects the repository, installs what it needs, and decides the
            test command itself — useful when the project has an unusual setup.
            The environment is then frozen: every manifest, lockfile, and build
            config is hashed, and the patch is refused if the repair changes any
            of them. Otherwise the proof would not be comparing like with like.
          </span>
        </span>
      </label>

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
