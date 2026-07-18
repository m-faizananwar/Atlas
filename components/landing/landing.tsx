import Link from "next/link";
import {
  ArrowRight,
  GitBranch,
  Radio,
  Search,
  GitFork,
  ShieldCheck,
  RotateCcw,
  FileText,
  CircleCheck,
  CircleX,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Eyebrow, Dot } from "@/components/ui/eyebrow";
import { SiteNav } from "@/components/landing/site-nav";

const STAGES = [
  {
    icon: GitBranch,
    name: "Release Commander",
    when: "Before deploy",
    body: "Scores the release from its diff, migration surface, and flag changes. Every factor cites the commit that triggered it.",
  },
  {
    icon: Radio,
    name: "Flight Recorder",
    when: "During deploy",
    body: "Appends every deploy, migration, flag toggle, and metric snapshot to one ordered evidence log.",
  },
  {
    icon: Search,
    name: "Production Investigator",
    when: "Incident",
    body: "Reconstructs the causal chain. Each edge is labelled observed, inferred, or uncertain and links to its source.",
  },
  {
    icon: GitFork,
    name: "TimeShift",
    when: "Counterfactual",
    body: "Asks which intervention would have prevented it. Branches the timeline against the same evidence.",
    signature: true,
  },
  {
    icon: ShieldCheck,
    name: "ProofPatch",
    when: "Remediation",
    body: "Writes a regression test derived from the incident, then a patch. Red before, green after — or it never ships.",
    signature: true,
  },
  {
    icon: RotateCcw,
    name: "Recovery",
    when: "Resolution",
    body: "Rollback or patched redeploy, with blast radius. Nothing executes without an explicit human approval.",
  },
  {
    icon: FileText,
    name: "Engineering Memory",
    when: "After",
    body: "Assembles the postmortem from artifacts already produced — including what would have prevented it.",
  },
];

export function Landing() {
  return (
    <div className="min-h-screen">
      <SiteNav />

      {/* Hero */}
      <section className="grain relative overflow-hidden">
        <div className="mx-auto max-w-6xl px-6 pt-20 pb-24 sm:pt-28">
          <Badge tone="signal" className="animate-rise mb-6">
            <Dot tone="signal" /> OpenAI Build Week · Developer Tools
          </Badge>
          <h1 className="animate-rise max-w-3xl text-4xl leading-[1.05] font-bold tracking-tight text-balance sm:text-6xl">
            Deploy. Break.
            <br />
            Watch AI <span className="text-signal">prove</span> the fix.
          </h1>
          <p className="text-muted-foreground animate-rise mt-6 max-w-xl text-[15px] leading-relaxed">
            Atlas is a supervised control plane for software delivery. It records the
            release, reconstructs the incident with linked evidence, replays the
            timeline you didn&apos;t take, and gates every fix behind a regression test
            that failed before it passed.
          </p>
          <div className="animate-rise mt-9 flex flex-wrap items-center gap-3">
            <Link href="/demo" className={buttonVariants({ size: "lg" })}>
              Run the demo <ArrowRight className="size-4" />
            </Link>
            <a
              href="https://github.com/m-faizananwar/Atlas"
              className={buttonVariants({ size: "lg", variant: "outline" })}
            >
              Read the source
            </a>
            <span className="text-muted-foreground font-mono text-[11px]">
              no API key required
            </span>
          </div>

          {/* Proof strip */}
          <div className="border-border/60 mt-16 grid gap-px overflow-hidden rounded-xl border bg-border/60 sm:grid-cols-3">
            {[
              { k: "The gate", v: "red → green", d: "A fix cannot ship unless a test that failed now passes." },
              { k: "The evidence", v: "observed · inferred · uncertain", d: "Every causal claim is classified and linked." },
              { k: "The boundary", v: "human approves", d: "Atlas proposes. You approve patches and recovery." },
            ].map((item) => (
              <div key={item.k} className="bg-card/60 p-5 backdrop-blur-sm">
                <Eyebrow>{item.k}</Eyebrow>
                <p className="text-signal mt-2 font-mono text-[13px]">{item.v}</p>
                <p className="text-muted-foreground mt-2 text-xs leading-relaxed">
                  {item.d}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* The problem */}
      <section className="border-border/60 border-t">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <Eyebrow>The expensive part</Eyebrow>
          <h2 className="mt-3 max-w-2xl text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
            Writing the patch is rarely the hard part. Reconstructing what happened is.
          </h2>
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            <Card className="border-fail/25 p-6">
              <Badge tone="fail">Today</Badge>
              <div className="mt-5 space-y-2.5">
                {[
                  "GitHub — what changed?",
                  "CI/CD — what shipped?",
                  "Datadog / Grafana — what moved?",
                  "Sentry — what threw?",
                  "Flag dashboard — what was toggled?",
                  "Slack — what does anyone already know?",
                ].map((line) => (
                  <div key={line} className="flex items-center gap-2.5 text-[13px]">
                    <CircleX className="text-fail/70 size-3.5 shrink-0" />
                    <span className="text-muted-foreground">{line}</span>
                  </div>
                ))}
              </div>
              <p className="text-muted-foreground/80 mt-5 font-mono text-[11px] leading-relaxed">
                Six tools, under pressure, at 2am — then a one-line fix.
              </p>
            </Card>
            <Card className="border-signal/25 p-6">
              <Badge tone="signal">With Atlas</Badge>
              <div className="mt-5 space-y-2.5">
                {[
                  "One ordered evidence log",
                  "One causal timeline, every edge sourced",
                  "One counterfactual branch",
                  "One patch, proven by a failing test",
                  "One approval, then recovery",
                  "One postmortem, already written",
                ].map((line) => (
                  <div key={line} className="flex items-center gap-2.5 text-[13px]">
                    <CircleCheck className="text-signal size-3.5 shrink-0" />
                    <span>{line}</span>
                  </div>
                ))}
              </div>
              <p className="text-muted-foreground/80 mt-5 font-mono text-[11px] leading-relaxed">
                One surface. The engineer supervises, not debugs.
              </p>
            </Card>
          </div>
        </div>
      </section>

      {/* The loop */}
      <section id="loop" className="border-border/60 border-t">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <Eyebrow>The loop</Eyebrow>
          <h2 className="mt-3 max-w-2xl text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
            Seven stages of one incident — not seven products.
          </h2>
          <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {STAGES.map((stage, i) => (
              <Card
                key={stage.name}
                className={
                  stage.signature
                    ? "border-signal/30 bg-signal/[0.04] p-5"
                    : "p-5"
                }
              >
                <div className="flex items-center gap-3">
                  <div
                    className={
                      "flex size-8 items-center justify-center rounded-md " +
                      (stage.signature
                        ? "bg-signal/15 text-signal"
                        : "bg-secondary text-muted-foreground")
                    }
                  >
                    <stage.icon className="size-4" />
                  </div>
                  <div>
                    <p className="text-[13px] font-semibold">{stage.name}</p>
                    <Eyebrow className="mt-0.5">{stage.when}</Eyebrow>
                  </div>
                  <span className="text-muted-foreground/40 ml-auto font-mono text-[11px]">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                </div>
                <p className="text-muted-foreground mt-4 text-xs leading-relaxed">
                  {stage.body}
                </p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Proof / differentiation */}
      <section id="proof" className="border-border/60 border-t">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <Eyebrow>What is actually different</Eyebrow>
          <h2 className="mt-3 max-w-2xl text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
            The market has strong investigation, remediation, and rollback products.
            Two things are missing from all of them.
          </h2>
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            <Card className="border-signal/30 p-6">
              <Badge tone="signal">01 · TimeShift</Badge>
              <h3 className="mt-4 text-lg font-semibold tracking-tight">
                Counterfactual replay against a real incident
              </h3>
              <p className="text-muted-foreground mt-3 text-[13px] leading-relaxed">
                Deterministic simulation testing lets you branch alternate execution
                paths — but only inside a pre-production sandbox. Traffic replay
                reproduces exactly what happened, with no way to change a variable.
                Atlas branches the timeline of an incident that already occurred and
                names the intervention that would have prevented it.
              </p>
            </Card>
            <Card className="border-signal/30 p-6">
              <Badge tone="signal">02 · ProofPatch</Badge>
              <h3 className="mt-4 text-lg font-semibold tracking-tight">
                A regression test derived from the incident
              </h3>
              <p className="text-muted-foreground mt-3 text-[13px] leading-relaxed">
                Test-first repair is well established — from a written issue, a commit,
                or a security scan. Atlas derives the failing test from the production
                signal itself, runs it in an isolated sandbox, and refuses to mark a fix
                ready unless it failed before and passes after.
              </p>
            </Card>
          </div>
          <p className="text-muted-foreground/70 mt-6 max-w-3xl font-mono text-[11px] leading-relaxed">
            We do not claim to out-investigate the incumbents, and we name our prior art:
            OpenAI Aardvark reproduces-then-patches from a commit; the Argo Rollouts
            self-healing demos close deploy → rollback → agent PR; Aurora generates
            postmortems from a reasoning trace. The full accounting is in the repository.
          </p>
        </div>
      </section>

      {/* Honesty */}
      <section id="honesty" className="border-border/60 border-t">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <Card className="border-warn/25 bg-warn/[0.03] p-8">
            <Badge tone="warn">Honesty boundary</Badge>
            <h2 className="mt-4 max-w-2xl text-xl font-semibold tracking-tight text-balance sm:text-2xl">
              The telemetry is synthetic. The proof is real.
            </h2>
            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              <div>
                <Eyebrow>Seeded and reproducible</Eyebrow>
                <p className="text-muted-foreground mt-2 text-[13px] leading-relaxed">
                  Metrics, logs, deploy events, and the anomaly are deterministic
                  fixtures, labelled as such in the interface. Nothing here is presented
                  as production data from a real company.
                </p>
              </div>
              <div>
                <Eyebrow>Genuinely executed</Eyebrow>
                <p className="text-muted-foreground mt-2 text-[13px] leading-relaxed">
                  The repository is a real git fixture. The regression test really runs
                  in a temporary sandbox — failing on the unpatched source, passing on
                  the patched one. That gate is not a mock.
                </p>
              </div>
            </div>
          </Card>
        </div>
      </section>

      {/* CTA */}
      <section className="border-border/60 border-t">
        <div className="mx-auto max-w-6xl px-6 py-20 text-center">
          <h2 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
            Watch a release break, then recover.
          </h2>
          <p className="text-muted-foreground mx-auto mt-4 max-w-md text-[13px] leading-relaxed">
            The full loop runs in about two minutes, in your browser, with no API key and
            no account.
          </p>
          <Link
            href="/demo"
            className={cn(buttonVariants({ size: "lg" }), "mt-8")}
          >
            Open the control room <ArrowRight className="size-4" />
          </Link>
        </div>
      </section>

      <footer className="border-border/60 border-t">
        <div className="text-muted-foreground/60 mx-auto flex max-w-6xl flex-col gap-2 px-6 py-8 font-mono text-[10px] tracking-wider sm:flex-row sm:items-center">
          <span>ATLAS / SUPERVISED AUTONOMY</span>
          <span className="sm:ml-auto">
            EVIDENCE-FIRST · REVERSIBLE · REVIEWABLE
          </span>
        </div>
      </footer>
    </div>
  );
}
