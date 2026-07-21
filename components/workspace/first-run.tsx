import Link from "next/link";
import { ArrowUpRight, Check, FlaskConical } from "lucide-react";
import { Term } from "@/components/ui/term";

/**
 * First run.
 *
 * A new workspace is empty — correctly, since nothing has been connected. But
 * an empty screen with a "Supervise release" button and no release is worse
 * than an empty screen: it invites a click that leads somewhere confusing.
 *
 * This states the three steps, marks the one that is already done, and offers
 * exactly one next action. The sandbox is presented as a separate, labelled
 * thing rather than as the workspace's own data.
 */
export function FirstRun({ hasRepositories }: { hasRepositories: boolean }) {
  const steps = [
    {
      title: "Repository workspace created",
      body: "Done when GitHub access was verified. Atlas never creates a workspace from signup alone.",
      done: true,
    },
    {
      title: "Connect a GitHub repository",
      body: "Atlas reads the repositories you authorise, and only those. Nothing is cloned or executed until you ask for it.",
      done: hasRepositories,
      action: { label: "Connect repository", href: "/app/repositories" as const },
    },
    {
      title: "Run a tool against it",
      body: "Release Commander finds fragility before it breaks. ProofPatch proves a fix on real code. Both propose; you decide.",
      done: false,
      action: hasRepositories
        ? { label: "Open repositories", href: "/app/repositories" as const }
        : undefined,
    },
  ];

  return (
    <section className="app-glass-panel animate-rise mt-8 rounded-2xl border border-white/10 p-6 sm:p-7">
      <p className="font-mono text-[9px] tracking-[0.15em] text-white/30 uppercase">
        Getting started
      </p>
      <h2 className="font-display mt-2 text-xl font-semibold tracking-tight">
        Three steps to your first run
      </h2>

      <ol className="mt-6 space-y-4">
        {steps.map((step, i) => (
          <li key={step.title} className="flex gap-4">
            <span
              className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border font-mono text-[10px] transition-colors ${
                step.done
                  ? "border-ok/40 bg-ok/10 text-ok"
                  : "border-white/15 text-white/40"
              }`}
            >
              {step.done ? <Check className="size-3" /> : i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p
                className={`text-sm font-medium ${step.done ? "text-white/45 line-through" : "text-white/85"}`}
              >
                {step.title}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-white/40">{step.body}</p>
              {step.action && !step.done && (
                <Link
                  href={step.action.href}
                  className="mt-3 inline-flex h-9 items-center gap-2 rounded-lg bg-white px-3.5 text-xs font-semibold text-black transition-all hover:-translate-y-0.5 hover:bg-white/90"
                >
                  {step.action.label} <ArrowUpRight className="size-3.5" />
                </Link>
              )}
            </div>
          </li>
        ))}
      </ol>

      {/* Offered as a distinct thing, not as this workspace's activity. */}
      <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-white/8 pt-5">
        <FlaskConical className="size-4 shrink-0 text-primary" />
        <p className="min-w-56 flex-1 text-xs leading-relaxed text-white/45">
          Want to see the whole workflow first? The sandbox runs a complete
          incident — deploy, investigation, <Term name="TimeShift" />,{" "}
          <Term name="ProofPatch" />, recovery — on synthetic telemetry that is
          labelled as such.
        </p>
        <Link
          href="/demo"
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3.5 text-xs font-medium text-white/70 transition-all hover:-translate-y-0.5 hover:bg-white/[0.07] hover:text-white"
        >
          Open the sandbox <ArrowUpRight className="size-3.5" />
        </Link>
      </div>
    </section>
  );
}
