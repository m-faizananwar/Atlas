import Link from "next/link";
import type { ReactNode } from "react";
import {
  Activity,
  ArrowUpRight,
  BrainCircuit,
  CheckCircle2,
  Code2,
  Database,
  ExternalLink,
  GitBranch,
  GitFork,
  KeyRound,
  LockKeyhole,
  RefreshCw,
  ServerCog,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import type { WorkspaceData } from "@/lib/workspace";
import type { RepoRelease } from "@/lib/github/releases";
import { cn } from "@/lib/utils";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { WorkspaceSettingsForm } from "@/components/workspace/workspace-forms";
import { MemoryWorkbench } from "@/components/workspace/memory-workbench";

/** A release plus the repository it came from, since the page spans several. */
type WorkspaceRelease = RepoRelease & { fullName: string };

/** A GitHub Actions run — the CI signal Flight Recorder ingests. */
type CiRun = {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
  branch: string;
  commitSha: string;
  event: string;
  createdAt: string;
  url: string;
  fullName: string;
};

const CI_STATE: Record<string, { label: string; dot: string; text: string }> = {
  success: { label: "Passed", dot: "bg-ok", text: "text-ok" },
  failure: { label: "Failed", dot: "bg-fail", text: "text-fail" },
  cancelled: { label: "Cancelled", dot: "bg-white/30", text: "text-white/45" },
  in_progress: { label: "Running", dot: "bg-primary", text: "text-primary" },
  queued: { label: "Queued", dot: "bg-warn", text: "text-warn" },
};

function ciStateOf(run: CiRun) {
  if (run.status !== "completed") return CI_STATE[run.status] ?? CI_STATE.in_progress;
  return CI_STATE[run.conclusion ?? ""] ?? { label: run.conclusion ?? "-", dot: "bg-white/25", text: "text-white/40" };
}

function formatRelative(timestamp: number) {
  const minutes = Math.max(1, Math.round((Date.now() - timestamp) / 60_000));
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  return `${hours}h ago`;
}

const RELEASE_STATE: Record<
  WorkspaceRelease["state"],
  { label: string; dot: string; text: string }
> = {
  // Version-cut states. These say a version exists, not that it shipped.
  published: { label: "Published", dot: "bg-ok", text: "text-ok" },
  prerelease: { label: "Prerelease", dot: "bg-warn", text: "text-warn" },
  draft: { label: "Draft", dot: "bg-white/30", text: "text-white/45" },
  tag: { label: "Tag", dot: "bg-primary/60", text: "text-primary" },
  // Deployment lifecycle, straight from GitHub.
  success: { label: "Succeeded", dot: "bg-ok", text: "text-ok" },
  failure: { label: "Failed", dot: "bg-fail", text: "text-fail" },
  error: { label: "Errored", dot: "bg-fail", text: "text-fail" },
  in_progress: { label: "In progress", dot: "bg-primary", text: "text-primary" },
  queued: { label: "Queued", dot: "bg-warn", text: "text-warn" },
  pending: { label: "Pending", dot: "bg-white/30", text: "text-white/45" },
  inactive: { label: "Inactive", dot: "bg-white/25", text: "text-white/35" },
};

/**
 * Release history read from the connected repositories.
 *
 * This page used to render an array that was empty on every code path. It now
 * shows what the repository actually records — the tags and releases the team
 * cut — because Atlas has no deployment pipeline of its own and inventing one
 * would undermine the only thing the product asks to be trusted about.
 *
 * Two absences are deliberate and stated in the UI rather than hidden: a tag
 * is not proof of a production deploy, and no risk score exists until Release
 * Commander has analysed that ref.
 */
export function DeploymentsPage({
  data,
  releases,
  unreachable,
  hasRepositories,
  ciRuns = [],
}: {
  data: WorkspaceData;
  releases: WorkspaceRelease[];
  unreachable: boolean;
  hasRepositories: boolean;
  ciRuns?: Array<CiRun>;
}) {
  const repositoryCount = data.githubRepositories?.length ?? 0;
  // Which question this page is answering depends entirely on what the
  // repository records. Deployments report whether something shipped; releases
  // and tags only report that a version was cut. Saying which is on screen is
  // the difference between a status and a guess.
  const deployed = releases.filter((release) => release.source === "deployment");
  const showingDeployments = deployed.length > 0;
  const live = deployed.filter((release) => release.state === "success").length;
  const broken = deployed.filter(
    (release) => release.state === "failure" || release.state === "error",
  ).length;
  return (
    <WorkspaceShell
      data={data}
      active="deployments"
      eyebrow="deployments"
      title="Release supervision"
      description={
        showingDeployments
          ? "Deployments read directly from GitHub, with the environment and status each one reported. Atlas observes them; it does not deploy, promote, or roll back."
          : "Release history read directly from the repositories you connected. These record that a version was cut - not that it reached production."
      }
    >
      <section className="mt-8 grid gap-3 sm:grid-cols-3">
        {showingDeployments ? (
          <>
            <Stat label="Deployments" value={String(deployed.length)} tone="text-white" />
            <Stat label="Succeeded" value={String(live)} tone={live ? "text-ok" : "text-white/40"} />
            <Stat
              label="Failed"
              value={String(broken)}
              tone={broken ? "text-fail" : "text-white/40"}
            />
          </>
        ) : (
          <>
            <Stat label="Releases found" value={String(releases.length)} tone="text-white" />
            {/* This slot read "Risk-analysed 0/N". Nothing writes a risk score
                to a release — it is null on every code path, and Release
                Commander analyses a repository, not a ref — so the number could
                never have moved off zero. A metric that cannot change is not a
                metric; it just looks like one that is always failing.

                Repository count is small, but it is genuinely computed and it
                explains the number above it. */}
            <Stat
              label="Repositories read"
              value={String(repositoryCount)}
              tone={repositoryCount ? "text-primary" : "text-white/40"}
            />
            <Stat label="Approval policy" value="Locked" tone="text-primary" />
          </>
        )}
      </section>

      <section className="mt-5 overflow-hidden rounded-2xl border border-white/10 bg-[#101414]">
        <div className="grid grid-cols-[1fr_auto] items-center border-b border-white/8 px-5 py-4">
          <div>
            <p className="font-mono text-[9px] tracking-wider text-white/30 uppercase">
              {showingDeployments ? "GitHub deployments" : "GitHub releases"}
            </p>
            <h2 className="font-display mt-1 text-lg font-semibold">
              {showingDeployments ? "Deployment history" : "Release history"}
            </h2>
          </div>
          <Activity className="text-primary size-4" />
        </div>

        {releases.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm text-white/55">
              {!hasRepositories
                ? "No repository connected yet."
                : unreachable
                  ? "Could not reach GitHub for the connected repositories."
                  : "No releases or tags found in the connected repositories."}
            </p>
            <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-white/35">
              {!hasRepositories
                ? "Atlas reads release history from the repositories you authorise, and only those."
                : unreachable
                  ? "This is usually a revoked installation or a rate limit. Nothing is cached, so the page will recover on its own once access returns."
                  : "Atlas lists what the repository records. A repository that has never been tagged has no release history to show."}
            </p>
            {!hasRepositories && (
              <Link
                href="/app/repositories"
                className="mt-5 inline-flex h-9 items-center gap-2 rounded-lg bg-white px-3.5 text-xs font-semibold text-black transition-all hover:-translate-y-0.5 hover:bg-white/90"
              >
                Connect a repository <ArrowUpRight className="size-3.5" />
              </Link>
            )}
          </div>
        ) : (
          releases.map((release) => {
            const state = RELEASE_STATE[release.state];
            return (
              <div
                key={release.id}
                className="grid gap-4 border-b border-white/7 px-5 py-5 last:border-0 md:grid-cols-[1fr_110px_120px_120px] md:items-center"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={cn("size-1.5 shrink-0 rounded-full", state.dot)} />
                    <p className="truncate text-sm font-medium text-white/80">{release.name}</p>
                    {release.environment && (
                      <span className="border-primary/20 bg-primary/[0.07] text-primary shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px]">
                        {release.environment}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 truncate font-mono text-[9px] text-white/45">
                    {release.fullName}
                    {release.commitSha && ` · ${release.commitSha}`}
                    {release.publishedAt && ` · ${formatRelative(release.publishedAt)}`}
                    {release.author && ` · ${release.author}`}
                  </p>
                </div>

                <div>
                  <p className="font-mono text-[8px] text-white/25 uppercase">State</p>
                  <p className={cn("mt-1 text-xs", state.text)}>{state.label}</p>
                </div>

                {/* Absent, not zero. A tag or deployment carries nothing risk
                    could be derived from, and a fabricated number here would
                    be the one lie that discredits the proof gate.

                    Release Commander does produce a real score, but it
                    analyses a repository rather than a ref, and it costs a
                    model call — so it stays an explicit action on
                    /app/repositories rather than something this page triggers
                    once per row on every render. */}
                <div>
                  <p className="font-mono text-[8px] text-white/25 uppercase">Risk</p>
                  <p
                    className="mt-1 text-xs font-semibold text-white/30"
                    title="Atlas does not score individual releases. Release Commander analyses a repository on request, under Repositories."
                  >
                    Not scored
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {/* A failed deploy is the one row where the next action is
                      obvious: reproduce and repair it. Deep-link to ProofPatch
                      with the repository pre-selected so the fix is one click
                      from the failure rather than a page away. */}
                  {(release.state === "failure" || release.state === "error") && (
                    <Link
                      href={`/app/repositories?repo=${encodeURIComponent(release.fullName)}#proofpatch`}
                      className="border-primary/25 bg-primary/[0.08] text-primary inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors hover:bg-primary/[0.14]"
                    >
                      <ShieldCheck className="size-3.5" /> Repair
                    </Link>
                  )}
                  <a
                    href={release.htmlUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs text-white/60 transition-colors hover:bg-white/[0.07] hover:text-white"
                  >
                    View <ExternalLink className="size-3.5" />
                  </a>
                </div>
              </div>
            );
          })
        )}
      </section>

      {releases.length > 0 && (
        <p className="mt-4 text-[11px] leading-relaxed text-white/30">
          {showingDeployments
            ? "Status and environment are reported by whatever performed the deploy - Actions, Vercel, or your own tooling. Atlas reads them; it does not deploy or verify that the service is healthy afterwards."
            : "These repositories record no GitHub deployments, so this is release history. A tag records that a version was cut, not that it reached production - Atlas does not infer deployment state it cannot observe."}
        </p>
      )}

      {/* CI ingestion — real GitHub Actions runs, the build/test signal, read
          the same way as deployments. Not seeded; each row is an actual
          workflow execution the operator can open on GitHub. */}
      {ciRuns.length > 0 && (
        <section className="mt-8 overflow-hidden rounded-2xl border border-white/10 bg-[#101414]">
          <div className="grid grid-cols-[1fr_auto] items-center border-b border-white/8 px-5 py-4">
            <div>
              <p className="font-mono text-[9px] tracking-wider text-white/30 uppercase">
                GitHub Actions
              </p>
              <h2 className="font-display mt-1 text-lg font-semibold">CI runs</h2>
            </div>
            <RefreshCw className="text-primary size-4" />
          </div>
          {ciRuns.map((run) => {
            const state = ciStateOf(run);
            return (
              <div
                key={run.id}
                className="grid gap-4 border-b border-white/7 px-5 py-4 last:border-0 md:grid-cols-[1fr_120px_120px] md:items-center"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={cn("size-1.5 shrink-0 rounded-full", state.dot)} />
                    <p className="truncate text-sm font-medium text-white/80">{run.name}</p>
                    <span className="shrink-0 rounded-full border border-white/8 px-2 py-0.5 font-mono text-[9px] text-white/35">
                      {run.event}
                    </span>
                  </div>
                  <p className="mt-1.5 truncate font-mono text-[9px] text-white/45">
                    {run.branch} · {run.commitSha} · {formatRelative(Date.parse(run.createdAt))}
                  </p>
                </div>
                <div>
                  <p className="font-mono text-[8px] text-white/25 uppercase">Result</p>
                  <p className={cn("mt-1 text-xs font-semibold", state.text)}>{state.label}</p>
                </div>
                <a
                  href={run.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs text-white/60 transition-colors hover:bg-white/[0.07] hover:text-white"
                >
                  Logs <ExternalLink className="size-3.5" />
                </a>
              </div>
            );
          })}
        </section>
      )}
    </WorkspaceShell>
  );
}

export function IncidentsPage({ data }: { data: WorkspaceData }) {
  return (
    <WorkspaceShell data={data} active="incidents" eyebrow="incidents" title="Incident intelligence" description="Evidence, causal findings, and remediation state stay connected to the release that produced them.">
      <section className="mt-8 grid gap-4">
        {/* This page mapped an always-empty array with no fallback, so a
            top-level nav item led to a header followed by nothing at all. It
            read as broken rather than empty. Atlas records an incident when a
            supervised run produces one, and it has never run here. */}
        {data.incidents.length === 0 && (
          <div className="rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center">
            <TriangleAlert className="mx-auto size-5 text-white/20" />
            <p className="mt-4 text-sm text-white/55">No incidents recorded.</p>
            <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-white/35">
              A failed deployment on a connected repository is recorded here
              automatically, and a verified ProofPatch repair records the
              incident it fixed. Nothing has been recorded for this workspace
              yet.
            </p>
            <Link
              href="/app/deployments"
              className="mt-5 inline-flex h-9 items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3.5 text-xs font-medium text-white/70 transition-all hover:-translate-y-0.5 hover:bg-white/[0.07] hover:text-white"
            >
              <Activity className="size-3.5" /> View deployments
            </Link>
          </div>
        )}
        {data.incidents.map((incident) => (
          <article key={incident.id} className="overflow-hidden rounded-2xl border border-fail/15 bg-[#101414]">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/8 bg-fail/[0.025] px-6 py-5">
              <div><div className="flex items-center gap-2"><TriangleAlert className="size-4 text-fail" /><span className="font-mono text-[9px] tracking-wider text-fail/80">{incident.severity.replace(/-/g, " ")} · {incident.id.split(":").pop()}</span></div><h2 className="font-display mt-3 text-xl font-semibold">{incident.title}</h2><p className="mt-2 text-xs text-white/35">Opened {formatRelative(incident.createdAt)}</p></div>
              <span className="rounded-full border border-warn/20 bg-warn/5 px-3 py-1 font-mono text-[9px] capitalize text-warn/80">{incident.status}</span>
            </div>
            <div className="grid gap-6 p-6 lg:grid-cols-[1fr_0.55fr]">
              <div>
                <p className="font-mono text-[9px] tracking-wider text-white/25 uppercase">
                  Evidence-linked cause
                </p>
                {/* rootCause is already a complete sentence from the
                    investigation or the deploy record. It used to have a period
                    appended unconditionally, which produced "..". */}
                <p className="mt-3 max-w-2xl text-sm leading-6 text-white/65">
                  {incident.rootCause.replace(/\.$/, "")}.
                </p>
              </div>
              {/* This carried an "Investigate now" button pointing at the
                  control room. The control room runs the seeded scenario and
                  cannot investigate this incident — the button promised to act
                  on the record beside it and would have opened an unrelated
                  synthetic one. A recorded incident is history; it has already
                  been through the gate. */}
              {/* A deploy failure has not been through the gate — Atlas
                  observed it, it did not repair it. Showing the proof-gate
                  panel there would imply a verification that never happened. */}
              {incident.severity === "deploy-failure" ? (
                <div className="border-warn/15 bg-warn/[0.03] rounded-xl border p-4">
                  <TriangleAlert className="text-warn size-4" />
                  <p className="mt-3 text-xs font-medium text-white/70">Observed, not repaired</p>
                  <p className="mt-2 text-[11px] leading-5 text-white/35">
                    Reported to GitHub by the platform that ran the deploy.
                    Atlas recorded it; it has not diagnosed or fixed it. Run
                    ProofPatch against this repository to attempt a verified
                    repair.
                  </p>
                  {/* The repo lives in the incident title
                      ("Deployment failed · <repo> · <env>"); parse it so
                      Repair lands in ProofPatch with the right repo selected. */}
                  <Link
                    href={`/app/repositories?repo=${encodeURIComponent(incident.title.split(" · ")[1] ?? "")}#proofpatch`}
                    className="border-primary/25 bg-primary/[0.08] text-primary mt-4 inline-flex h-9 items-center gap-2 rounded-lg border px-3.5 text-xs font-medium transition-colors hover:bg-primary/[0.14]"
                  >
                    <ShieldCheck className="size-3.5" /> Repair with ProofPatch
                  </Link>
                </div>
              ) : (
                <div className="border-primary/12 bg-primary/[0.025] rounded-xl border p-4">
                  <ShieldCheck className="text-primary size-4" />
                  <p className="mt-3 text-xs font-medium text-white/70">Proof gate</p>
                  <p className="mt-2 text-[11px] leading-5 text-white/35">
                    {incident.status === "recovered"
                      ? "Recovery was released only after the regression failed before the patch and passed after it."
                      : "Recovery stays locked until the regression fails before and passes after the candidate patch."}
                  </p>
                </div>
              )}
            </div>
          </article>
        ))}
      </section>
    </WorkspaceShell>
  );
}

const githubMessages: Record<string, { tone: string; message: string }> = {
  connected: { tone: "border-ok/20 bg-ok/5 text-ok/80", message: "GitHub installation verified. Selected repositories are synchronized." },
  "not-configured": { tone: "border-warn/20 bg-warn/5 text-warn/80", message: "Create and configure the Atlas GitHub App before connecting an account." },
  "invalid-flow": { tone: "border-fail/20 bg-fail/5 text-fail/80", message: "The GitHub authorization expired or could not be verified. Start again." },
  "oauth-failed": { tone: "border-fail/20 bg-fail/5 text-fail/80", message: "GitHub authorization did not complete. No installation was attached." },
  "invalid-installation": { tone: "border-fail/20 bg-fail/5 text-fail/80", message: "Atlas could not prove that this installation belongs to the signed-in GitHub user." },
  "sync-failed": { tone: "border-fail/20 bg-fail/5 text-fail/80", message: "The installation was authorized, but repository synchronization failed. Check the migration and App permissions." },
};

export function RepositoriesPage({
  data,
  githubStatus,
  children,
}: {
  data: WorkspaceData;
  githubStatus?: string;
  // The repository tools (Release Commander, ProofPatch, Infrastructure) used
  // to render in a div AFTER this component, outside the shell — so they landed
  // a full viewport below the installations, with no sidebar, and were easy to
  // miss entirely. They belong inside the shell's scroll, below the
  // installations they operate on.
  children?: ReactNode;
}) {
  const activeRepositories = data.githubRepositories.filter((repository) => repository.syncStatus === "active");
  const feedback = githubStatus ? githubMessages[githubStatus] : null;
  return (
    <WorkspaceShell data={data} active="repositories" eyebrow="source authority" title="GitHub installations" description="Atlas observes only repositories explicitly granted to its GitHub App. Installation access-not a pasted URL-is the authorization boundary.">
      {feedback && <div className={cn("mt-7 rounded-xl border px-4 py-3 text-xs", feedback.tone)}>{feedback.message}</div>}
      <section className="mt-8 grid gap-4 xl:grid-cols-[1fr_0.72fr]">
        <div className="space-y-3">
          {activeRepositories.map((repository) => (
            <article key={repository.id} className="group rounded-2xl border border-primary/12 bg-[#101414] p-5 transition-colors hover:border-primary/25">
              <div className="flex flex-wrap items-start justify-between gap-4"><div className="flex gap-3"><span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><GitFork className="size-4" /></span><div><h2 className="text-sm font-semibold text-white/80">{repository.fullName}</h2><p className="mt-1 text-xs text-white/30">Installation #{repository.installationId} · synchronized {formatRelative(repository.lastSyncedAt)}</p></div></div><a href={repository.htmlUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-ok/15 bg-ok/5 px-2.5 py-1 font-mono text-[8px] text-ok/75">AUTHORIZED <ExternalLink className="size-2.5" /></a></div>
              <div className="mt-5 grid gap-3 sm:grid-cols-3"><MiniStatus icon={CheckCircle2} label="Access" value={repository.private ? "Private grant" : "Public grant"} /><MiniStatus icon={Code2} label="Default branch" value={repository.defaultBranch} /><MiniStatus icon={ShieldCheck} label="Patch scope" value="Approval-locked" /></div>
            </article>
          ))}
          {activeRepositories.length === 0 && <div className="rounded-2xl border border-dashed border-white/10 bg-[#0e1111] p-10 text-center"><LockKeyhole className="mx-auto size-5 text-white/20" /><p className="mt-3 text-sm text-white/50">No GitHub repositories authorized</p><p className="mx-auto mt-2 max-w-md text-xs leading-5 text-white/45">Install the Atlas GitHub App and select the repositories it may observe. Atlas does not accept repository URLs as proof of access.</p></div>}

          <div className="rounded-2xl border border-white/8 bg-black/15 p-5">
            <div className="flex items-start gap-3"><span className="grid size-9 place-items-center rounded-xl bg-warn/8 text-warn"><GitBranch className="size-4" /></span><div><p className="font-mono text-[8px] tracking-wider text-warn/60 uppercase">Built-in synthetic fixture</p><h3 className="mt-1 text-sm font-medium text-white/65">checkout-service</h3><p className="mt-1 text-xs text-white/45">Used only for the deterministic judge replay. This is not presented as an authorized GitHub connection.</p></div></div>
          </div>
        </div>
        <div className="space-y-4">
          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#101414] p-6">
            <div className="absolute -right-10 -top-10 size-32 rounded-full bg-primary/7 blur-3xl" />
            <div className="relative"><span className="grid size-10 place-items-center rounded-xl border border-white/8 bg-white/[0.035] text-primary"><GitFork className="size-5" /></span><h2 className="font-display mt-5 text-lg font-semibold">Authorize GitHub</h2><p className="mt-2 text-xs leading-5 text-white/35">Atlas verifies your GitHub identity, opens the official installation screen, and synchronizes only the repositories you select.</p>
              <div className="mt-5 space-y-3"><Policy label="Authorization" value="OAuth + PKCE" /><Policy label="Repository access" value="Installation token" /><Policy label="Uninstall behavior" value="Automatic unsync" /></div>
              {data.githubAppConfigured ? <Link href="/api/github/connect" className="mt-6 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground transition-all hover:-translate-y-0.5 hover:brightness-105"><GitFork className="size-3.5" /> Connect GitHub App</Link> : <div className="mt-6 rounded-xl border border-warn/15 bg-warn/[0.035] p-4"><p className="text-xs font-medium text-warn/80">App credentials required</p><p className="mt-2 text-[11px] leading-5 text-white/35">Create the GitHub App using <code className="text-white/55">docs/21_GITHUB_APP_SETUP.md</code>, then add its six server-only environment values.</p></div>}
            </div>
          </div>
          {data.githubInstallations.map((installation) => <div key={installation.id} className="rounded-xl border border-white/8 bg-[#101414] p-4"><div className="flex items-center justify-between gap-3"><div><p className="text-xs font-medium text-white/65">{installation.accountLogin}</p><p className="mt-1 font-mono text-[8px] text-white/25">INSTALLATION #{installation.id} · {installation.repositorySelection}</p></div><span className={cn("rounded-full border px-2 py-1 font-mono text-[8px] uppercase", installation.status === "active" ? "border-ok/15 text-ok/70" : "border-fail/15 text-fail/70")}>{installation.status}</span></div>{installation.status !== "active" && <p className="mt-3 flex items-center gap-2 text-[10px] text-white/30"><RefreshCw className="size-3" /> Reinstall to resume synchronization; history remains intact.</p>}</div>)}
        </div>
      </section>
      {children && <div className="mt-8">{children}</div>}
    </WorkspaceShell>
  );
}

export function MemoryPage({ data }: { data: WorkspaceData }) {
  return (
    <WorkspaceShell data={data} active="memory" eyebrow="engineering memory" title="What Atlas remembers" description="Ask about the repository's real history - commits, pull requests, files, and recorded incidents - and Atlas answers from evidence, citing each source.">
      {/* The point of the pillar: talk to it, and see it. Both are grounded in
          the repository's real commits, PRs, files, and the incidents and
          repairs the workspace has recorded — cited, nothing invented. */}
      <section className="mt-8">
        <MemoryWorkbench
          repositories={(data.githubRepositories ?? [])
            .filter((r) => r.syncStatus === "active")
            .map((r) => ({ fullName: r.fullName }))}
        />
      </section>

      <section className="mt-4 flex items-center gap-3">
        <div className="h-px flex-1 bg-white/8" />
        <p className="font-mono text-[9px] tracking-wider text-white/25 uppercase">Recorded patterns</p>
        <div className="h-px flex-1 bg-white/8" />
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-[1fr_0.42fr]">
        <div className="space-y-4">
          {/* Same defect as incidents: an always-empty map with no fallback,
              beside a sidebar confidently listing retrieval thresholds. The
              pairing implied a configured system returning zero results rather
              than a feature that has never run. */}
          {data.memories.length === 0 && (
            <div className="rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center">
              <BrainCircuit className="mx-auto size-5 text-white/20" />
              <p className="mt-4 text-sm text-white/55">No patterns recorded yet.</p>
              <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-white/35">
                A verified ProofPatch repair records the pattern it fixed here.
                Until one has run, there are no stored patterns - but you can
                still ask Engineering Memory above about the repository&apos;s
                commits, pull requests, and incidents.
              </p>
            </div>
          )}
          {data.memories.map((memory) => (
            <article key={memory.id} className="rounded-2xl border border-primary/12 bg-[#101414] p-6">
              <div className="flex items-start justify-between gap-4"><span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><BrainCircuit className="size-5" /></span><span className="font-mono text-[9px] text-white/25">{formatRelative(memory.createdAt)}</span></div>
              <h2 className="font-display mt-5 text-xl font-semibold">{memory.title}</h2><p className="mt-3 max-w-3xl text-sm leading-6 text-white/48">{memory.summary}</p>
              <div className="mt-6 flex flex-wrap gap-3"><span className="rounded-lg border border-white/8 px-3 py-2 text-xs text-white/45"><b className="text-white/75">{memory.confidence}%</b> confidence</span><span className="rounded-lg border border-white/8 px-3 py-2 text-xs text-white/45"><b className="text-white/75">{memory.evidenceCount}</b> evidence ref{memory.evidenceCount === 1 ? "" : "s"}</span></div>
            </article>
          ))}
        </div>
        <aside className="rounded-2xl border border-white/10 bg-[#101414] p-6"><Database className="size-5 text-warn" /><h2 className="font-display mt-4 text-lg font-semibold">Retrieval policy</h2><div className="mt-5 space-y-4"><Policy label="Evidence threshold" value="≥ 3 refs" /><Policy label="Confidence floor" value="≥ 75%" /><Policy label="Current library" value={`${data.memories.length} ${data.memories.length === 1 ? "pattern" : "patterns"}`} /><Policy label="Storage" value={data.provider} /></div><p className="mt-6 text-[11px] leading-5 text-white/30">Memories support investigation; they never authorize a deployment or patch.</p></aside>
      </section>
    </WorkspaceShell>
  );
}

export function SettingsPage({ data }: { data: WorkspaceData }) {
  return (
    <WorkspaceShell data={data} active="settings" eyebrow="settings" title="Workspace controls" description="Manage the identity and operating boundary shown throughout Atlas.">
      <section className="mt-8 grid gap-4 xl:grid-cols-[1fr_0.55fr]">
        <WorkspaceSettingsForm fullName={data.user.fullName} workspaceName={data.workspace.name} />
        <div className="rounded-2xl border border-white/10 bg-[#101414] p-6"><KeyRound className="size-5 text-primary" /><h2 className="font-display mt-4 text-lg font-semibold">Security posture</h2><div className="mt-6 space-y-4"><Policy label="Identity provider" value={data.provider === "local" ? "Local SQLite" : "Supabase Auth"} /><Policy label="Role" value={data.role} /><Policy label="Session" value="HttpOnly" /><Policy label="Actions" value="Approval-locked" /></div><div className="mt-6 rounded-xl border border-warn/15 bg-warn/[0.035] p-4"><div className="flex items-center gap-2 text-xs font-medium text-warn/80"><ServerCog className="size-3.5" /> Runtime boundary</div><p className="mt-2 text-[11px] leading-5 text-white/35">The local provider is for this single-process MVP. Hosted production upgrades identity to Supabase without changing these routes.</p></div></div>
      </section>
    </WorkspaceShell>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone: string }) { return <div className="rounded-2xl border border-white/10 bg-[#101414] p-5"><p className="font-mono text-[9px] text-white/25 uppercase">{label}</p><p className={cn("mt-3 text-2xl font-semibold", tone)}>{value}</p></div>; }
function MiniStatus({ icon: Icon, label, value }: { icon: typeof CheckCircle2; label: string; value: string }) { return <div className="rounded-lg border border-white/7 bg-black/15 p-3"><Icon className="size-3.5 text-primary/70" /><p className="mt-3 font-mono text-[8px] text-white/25 uppercase">{label}</p><p className="mt-1 text-[11px] text-white/55">{value}</p></div>; }
function Policy({ label, value }: { label: string; value: string }) { return <div className="flex items-center justify-between gap-3 border-b border-white/7 pb-3 text-xs last:border-0"><span className="text-white/35">{label}</span><span className="font-mono text-[9px] capitalize text-white/65">{value}</span></div>; }
