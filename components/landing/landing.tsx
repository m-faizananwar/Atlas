import Link from "next/link";
import {
  ArrowUpRight,
  ArrowRight,
  ArrowDown,
  Play,
  Sparkles,
  Check,
  Radio,
  ScanSearch,
  GitFork,
  ShieldCheck,
  RotateCcw,
  FileText,
  GitBranch,
} from "lucide-react";

import { SiteNav } from "@/components/landing/site-nav";
import { SmoothScroll } from "@/components/landing/smooth-scroll";

export function Landing() {
  return (
    <div
      id="top"
      className="dark text-foreground relative min-h-svh overflow-x-clip bg-[#08080a]"
    >
      {/* hero-matched ambient: glows distributed down the whole page so every
          section below the hero gets the same gradient bloom */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute top-[30%] right-[2%] h-[44rem] w-[44rem] rounded-full bg-[radial-gradient(circle,rgba(214,247,224,0.16),transparent_62%)] blur-3xl" />
        <div className="absolute top-[46%] -left-[8%] h-[40rem] w-[40rem] rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.07),transparent_64%)] blur-3xl" />
        <div className="absolute top-[64%] right-[6%] h-[42rem] w-[42rem] rounded-full bg-[radial-gradient(circle,rgba(214,247,224,0.14),transparent_62%)] blur-3xl" />
        <div className="absolute top-[82%] -left-[4%] h-[40rem] w-[40rem] rounded-full bg-[radial-gradient(circle,rgba(214,247,224,0.11),transparent_64%)] blur-3xl" />
        <div
          className="absolute inset-0 opacity-[0.3]"
          style={{
            backgroundImage:
              "radial-gradient(rgba(255,255,255,0.5) 0.5px, transparent 0.6px)",
            backgroundSize: "48px 48px",
          }}
        />
      </div>

      <SiteNav />
      <SmoothScroll />

      <Hero />
      <Thesis />
      <LoopSection />
      <ProofSection />
      <CTA />
      <Footer />
    </div>
  );
}

/* ------------------------------ HERO ------------------------------ */

const heroNodes = [
  {
    icon: Radio,
    name: "Record",
    phase: "01",
    pos: "top-[16%] left-[5%] sm:left-[7%]",
    align: "left" as const,
  },
  {
    icon: ScanSearch,
    name: "Investigate",
    phase: "02",
    pos: "top-[22%] right-[5%] sm:right-[7%]",
    align: "right" as const,
  },
  {
    icon: GitFork,
    name: "TimeShift",
    phase: "03",
    pos: "bottom-[24%] left-[5%] sm:left-[8%]",
    align: "left" as const,
  },
  {
    icon: ShieldCheck,
    name: "Prove",
    phase: "04",
    pos: "bottom-[20%] right-[5%] sm:right-[7%]",
    align: "right" as const,
  },
];

function Hero() {
  return (
    <section className="px-3 pt-20 sm:px-4 sm:pt-24">
      <div className="grain relative mx-auto flex min-h-[42rem] flex-col overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#080809] sm:min-h-[46rem]">
        {/* radial light source bleeding in from the upper-right */}
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute -top-[10%] right-[2%] h-[42rem] w-[42rem] rounded-full bg-[radial-gradient(circle,rgba(214,247,224,0.55),rgba(180,200,190,0.15)_45%,transparent_70%)] opacity-70 blur-2xl" />
          <div className="absolute top-[30%] right-[18%] h-[26rem] w-[26rem] rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.35),transparent_65%)] opacity-50 blur-3xl" />
          <div className="absolute inset-0 bg-[radial-gradient(120%_120%_at_50%_30%,transparent_40%,rgba(0,0,0,0.7))]" />
          <div
            className="absolute inset-0 opacity-[0.5]"
            style={{
              backgroundImage:
                "radial-gradient(rgba(255,255,255,0.6) 0.5px, transparent 0.6px)",
              backgroundSize: "46px 46px",
              maskImage: "radial-gradient(80% 80% at 50% 60%, black, transparent)",
            }}
          />
        </div>

        {/* faint connector rails between the orbital nodes */}
        <svg
          aria-hidden
          className="hero-connectors pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 1000 600"
          preserveAspectRatio="none"
        >
          <g fill="none" stroke="rgba(255,255,255,0.10)" strokeWidth="1">
            <path d="M150 150 C 320 150, 360 250, 500 250" />
            <path d="M850 190 C 700 190, 660 280, 500 280" />
            <path d="M150 470 C 330 470, 380 360, 500 320" />
            <path d="M850 440 C 690 440, 640 350, 500 320" />
          </g>
        </svg>

        {/* orbital nodes — the four stages of the loop */}
        {heroNodes.map((n) => {
          const Icon = n.icon;
          return (
            <div
              key={n.name}
              className={`hero-node absolute z-10 hidden items-center gap-3 md:flex ${n.pos} ${
                n.align === "right" ? "flex-row-reverse text-right" : ""
              }`}
            >
              <span className="flex size-11 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-white/90 backdrop-blur-sm">
                <Icon className="size-4.5" strokeWidth={1.75} />
              </span>
              <div>
                <p className="flex items-center gap-1.5 text-[15px] font-medium text-white">
                  <span className="size-1.5 rounded-full bg-white/60" />
                  {n.name}
                </p>
                <p className="font-mono text-xs text-white/45">Phase {n.phase}</p>
              </div>
            </div>
          );
        })}

        {/* center stack */}
        <div className="relative z-20 mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-6 py-24 text-center">
          <Link
            href="/demo"
            className="animate-rise flex size-12 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-white backdrop-blur-sm transition-colors hover:bg-white/15"
            aria-label="Run the demo"
          >
            <Play className="size-4 fill-current" />
          </Link>

          <a
            href="#proof"
            className="animate-rise mt-7 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-1.5 font-mono text-[11px] tracking-wide text-white/80 backdrop-blur-sm transition-colors [animation-delay:40ms] hover:bg-white/10"
          >
            <Sparkles className="size-3.5" />
            See how the proof gate works
            <ArrowRight className="size-3.5" />
          </a>

          <h1 className="animate-rise font-display mt-7 text-5xl leading-[1.02] font-semibold tracking-tight text-balance text-white [animation-delay:60ms] sm:text-6xl lg:text-[5rem]">
            Stop shipping fixes{" "}
            <span className="bg-gradient-to-r from-white via-white/75 to-white/25 bg-clip-text text-transparent">
              unproven.
            </span>
          </h1>

          <p className="animate-rise mt-6 max-w-xl text-lg leading-relaxed text-balance text-white/65 [animation-delay:120ms]">
            Most incident tools stop at a theory. Atlas reconstructs the causal chain
            from linked evidence, replays the timeline you didn&apos;t take, and refuses
            to call a patch ready until a test that failed now passes.
          </p>

          <div className="animate-rise mt-9 flex flex-wrap items-center justify-center gap-3 [animation-delay:180ms]">
            <Link
              href="/signup"
              className="inline-flex h-11 items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-5 text-[15px] font-medium text-white backdrop-blur-sm transition-colors hover:bg-white/12"
            >
              Create workspace
              <ArrowUpRight className="size-4" />
            </Link>
            <Link
              href="/demo"
              className="inline-flex h-11 items-center rounded-full bg-white px-6 text-[15px] font-semibold text-black transition-colors hover:bg-white/90"
            >
              Try guest demo
            </Link>
          </div>
        </div>

        {/* bottom-left scroll cue */}
        <a
          href="#thesis"
          className="absolute bottom-6 left-6 z-20 flex items-center gap-3 text-white/60 transition-colors hover:text-white"
        >
          <span className="flex size-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] backdrop-blur-sm">
            <ArrowDown className="size-4" />
          </span>
          <span className="font-mono text-xs tracking-wide">01 / 04 · Scroll down</span>
        </a>

        {/* bottom-right stage pager */}
        <div className="absolute right-6 bottom-7 z-20 hidden text-right sm:block">
          <p className="text-sm text-white/70">Incident stages</p>
          <div className="mt-2 flex items-center justify-end gap-1.5">
            <span className="h-1 w-8 rounded-full bg-white/70" />
            <span className="h-1 w-5 rounded-full bg-white/25" />
            <span className="h-1 w-5 rounded-full bg-white/25" />
            <span className="h-1 w-5 rounded-full bg-white/25" />
          </div>
        </div>
      </div>

      {/* trust strip beneath the panel */}
      <div className="text-muted-foreground mx-auto mt-8 flex max-w-5xl flex-wrap items-center justify-center gap-x-8 gap-y-3 font-mono text-xs">
        <span className="flex items-center gap-1.5">
          <Check className="text-primary size-3.5" /> Red → green gate before ship
        </span>
        <span className="flex items-center gap-1.5">
          <Check className="text-primary size-3.5" /> Human-in-the-loop approval
        </span>
        <span className="flex items-center gap-1.5">
          <Check className="text-primary size-3.5" /> Evidence-linked causal claims
        </span>
      </div>
    </section>
  );
}

/* ----------------------------- THESIS ----------------------------- */

function Thesis() {
  return (
    <section id="thesis" className="scroll-mt-24 px-4 py-12 sm:py-14">
      <div className="mx-auto max-w-6xl text-center" data-animate>
        <p className="text-primary font-mono text-xs tracking-[0.18em] uppercase">
          Why the loop matters
        </p>
        <p className="font-display mt-5 text-3xl leading-tight font-medium tracking-tight text-balance sm:text-4xl lg:text-5xl">
          Most tools stop at{" "}
          <span className="text-muted-foreground decoration-fail/60 line-through">
            root cause
          </span>
          . Atlas proves the fix{" "}
          <span className="text-primary">before you ship it</span> and shows you{" "}
          <span className="text-primary">the timeline you avoided</span>.
        </p>
        <p className="text-muted-foreground mx-auto mt-6 max-w-2xl">
          The evidence gathered during investigation is the exact material a reviewer
          needs to trust the patch. It is one connected workflow, from &ldquo;what
          broke?&rdquo; to &ldquo;here is a test that proves it is fixed.&rdquo;
        </p>
      </div>
    </section>
  );
}

/* ------------------------------ LOOP ------------------------------ */

const loopNodes = [
  {
    icon: Radio,
    tag: "Source",
    title: "Deploy events + telemetry",
    body: "Every deploy, migration, flag toggle, and metric snapshot appended to one ordered evidence log.",
  },
  {
    icon: ScanSearch,
    tag: "Reason",
    title: "Causal chain, classified",
    body: "Each edge is labelled observed, inferred, or uncertain — and links back to the commit, log, or metric window behind it.",
  },
  {
    icon: ShieldCheck,
    tag: "Destination",
    title: "A patch with executable proof",
    body: "A regression test derived from the incident runs in a sandbox. Fails before, passes after — or the fix never reaches you.",
  },
];

const stages = [
  { icon: GitBranch, name: "Release Commander", when: "Before deploy" },
  { icon: Radio, name: "Flight Recorder", when: "During deploy" },
  { icon: ScanSearch, name: "Investigator", when: "Incident" },
  { icon: GitFork, name: "TimeShift", when: "Counterfactual" },
  { icon: ShieldCheck, name: "ProofPatch", when: "Remediation" },
  { icon: RotateCcw, name: "Recovery", when: "Resolution" },
  { icon: FileText, name: "Engineering Memory", when: "After" },
];

function LoopSection() {
  return (
    <section id="loop" className="scroll-mt-24 px-6 py-24 sm:px-10 lg:px-16">
      <div className="mx-auto max-w-none">
        <SectionHead
          kicker="The delivery loop"
          title="Every incident produces its own proof."
          desc="A closed loop wired source → reasoning → destination. Deploy evidence feeds a causal graph that becomes the regression test gating the fix — and the postmortem writes itself from the same artifacts."
        />
        <div className="mt-12 grid items-stretch gap-4 md:grid-cols-3">
          {loopNodes.map((n, i) => {
            const Icon = n.icon;
            return (
              <div key={n.tag} data-animate-card className="relative">
                <div className="grain relative h-full overflow-hidden rounded-3xl border border-white/10 bg-[#080809] p-6">
                  <div aria-hidden className="pointer-events-none absolute inset-0">
                    <div className="absolute -top-[30%] right-0 h-[22rem] w-[22rem] rounded-full bg-[radial-gradient(circle,rgba(214,247,224,0.50),rgba(180,200,190,0.12)_45%,transparent_70%)] opacity-65 blur-2xl" />
                    <div className="absolute top-[25%] right-[15%] h-[14rem] w-[14rem] rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.28),transparent_65%)] opacity-45 blur-3xl" />
                    <div className="absolute inset-0 bg-[radial-gradient(120%_120%_at_50%_20%,transparent_40%,rgba(0,0,0,0.55))]" />
                  </div>
                  <span className="relative z-10 font-mono text-[10px] tracking-[0.16em] text-white/50 uppercase">
                    {n.tag}
                  </span>
                  <div className="relative z-10 mt-4 flex size-11 items-center justify-center rounded-2xl border border-white/15 bg-white/[0.06] text-white/90 backdrop-blur-sm">
                    <Icon className="size-5" strokeWidth={1.75} />
                  </div>
                  <h3 className="font-display relative z-10 mt-4 text-lg font-medium text-white">
                    {n.title}
                  </h3>
                  <p className="relative z-10 mt-2 text-sm leading-relaxed text-white/55">
                    {n.body}
                  </p>
                </div>
                {i < loopNodes.length - 1 && (
                  <span className="absolute top-1/2 -right-3.5 z-10 hidden -translate-y-1/2 text-white/40 md:block">
                    →
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* seven stages strip */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {stages.map((s) => (
            <div
              key={s.name}
              data-animate-card
              className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 backdrop-blur-sm"
            >
              <s.icon className="size-4 shrink-0 text-white/70" strokeWidth={1.75} />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-white">{s.name}</p>
                <p className="font-mono text-[10px] tracking-wide text-white/40">
                  {s.when}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------ PROOF ----------------------------- */

function ProofSection() {
  return (
    <section id="proof" className="scroll-mt-24 px-4 py-24">
      <div className="mx-auto max-w-none">
        <div className="grain relative overflow-hidden rounded-[2rem] border border-white/10 bg-[#080809] p-8 sm:p-12">
          <div aria-hidden className="pointer-events-none absolute inset-0">
            <div className="absolute -top-[20%] right-[2%] h-[36rem] w-[36rem] rounded-full bg-[radial-gradient(circle,rgba(214,247,224,0.50),rgba(180,200,190,0.12)_45%,transparent_70%)] opacity-65 blur-2xl" />
            <div className="absolute top-[30%] right-[18%] h-[22rem] w-[22rem] rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.28),transparent_65%)] opacity-45 blur-3xl" />
            <div className="absolute inset-0 bg-[radial-gradient(120%_120%_at_50%_20%,transparent_40%,rgba(0,0,0,0.55))]" />
          </div>
          <div
            data-animate
            className="relative z-10 grid items-center gap-10 lg:grid-cols-[1fr_auto]"
          >
            <div>
              <div className="flex items-center gap-3">
                <span className="rounded-full border border-white/15 px-2.5 py-1 font-mono text-[10px] tracking-wide text-white/60">
                  THE GATE
                </span>
                <span className="font-mono text-xs text-white/45">Phase 04 · Prove</span>
              </div>
              <h2 className="font-display mt-5 max-w-2xl text-3xl leading-tight font-semibold tracking-tight text-balance text-white sm:text-4xl">
                A fix is not ready because the AI says so. It is ready because a test
                that failed now passes.
              </h2>
              <p className="mt-4 max-w-xl text-white/55">
                Test-first repair is well established — from a written issue, a commit,
                or a security scan. Atlas derives the failing test from the production
                signal itself, runs it in an isolated sandbox, and structurally cannot
                mark the patch ready unless it failed before and passes after.
              </p>
              <div className="mt-6 flex flex-wrap gap-2 font-mono text-[11px] text-white/40">
                {[
                  "Incident-derived test",
                  "Isolated sandbox run",
                  "Red → green enforced",
                  "Human approves",
                ].map((t) => (
                  <span
                    key={t}
                    className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 backdrop-blur-sm"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex shrink-0 justify-center">
              <div className="w-full max-w-xs rounded-2xl border border-white/12 bg-black/50 p-4 font-mono text-[11px] leading-relaxed backdrop-blur-sm">
                <p className="text-white/40">$ node --test</p>
                <p className="text-fail mt-2">× cache namespace fallback is absent</p>
                <p className="text-white/30">— applying patch —</p>
                <p className="text-ok mt-2">✓ fallback protects a cold v2 cache</p>
                <p className="mt-3 border-t border-white/10 pt-3 text-white/60">
                  verify.result <span className="text-ok">{"{ passed: true }"}</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------ CTA ------------------------------- */

function CTA() {
  return (
    <section id="access" className="scroll-mt-24 px-4 pb-28">
      <div className="grain relative mx-auto max-w-none overflow-hidden rounded-[2.5rem] border border-white/10 bg-[#080809] px-6 py-16 text-center sm:py-20">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute -top-[20%] right-[8%] h-[40rem] w-[40rem] rounded-full bg-[radial-gradient(circle,rgba(214,247,224,0.50),rgba(180,200,190,0.12)_45%,transparent_70%)] opacity-65 blur-2xl" />
          <div className="absolute top-[20%] right-[22%] h-[26rem] w-[26rem] rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.28),transparent_65%)] opacity-45 blur-3xl" />
          <div className="absolute inset-0 bg-[radial-gradient(120%_120%_at_50%_10%,transparent_40%,rgba(0,0,0,0.65))]" />
          <div
            className="absolute inset-0 opacity-[0.06] [mask-image:radial-gradient(70%_70%_at_50%_0%,black,transparent)]"
            style={{
              backgroundImage:
                "radial-gradient(rgba(255,255,255,0.8) 0.5px, transparent 0.6px)",
              backgroundSize: "46px 46px",
            }}
          />
        </div>
        <p
          data-animate
          className="relative z-10 font-mono text-xs tracking-[0.18em] text-white/50 uppercase"
        >
          Built at OpenAI Build Week · in active development
        </p>
        <h2
          data-animate
          className="font-display relative z-10 mx-auto mt-5 max-w-2xl text-4xl leading-tight font-semibold tracking-tight text-balance text-white sm:text-5xl"
        >
          Watch a release break, then recover.
        </h2>
        <p data-animate className="relative z-10 mx-auto mt-5 max-w-xl text-white/55">
          Create a persistent workspace for your team, or run the complete judge-safe
          sandbox without an account. Synthetic telemetry, real test execution.
        </p>
        <div data-animate className="relative z-10 mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/signup"
            className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-6 text-[15px] font-semibold text-black transition-colors hover:bg-white/90"
          >
            Create your workspace
            <ArrowUpRight className="size-4" />
          </Link>
          <Link
            href="/demo"
            className="inline-flex h-11 items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-5 text-[15px] font-medium text-white backdrop-blur-sm transition-colors hover:bg-white/12"
          >
            Open guest sandbox
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ----------------------------- FOOTER ----------------------------- */

function Footer() {
  return (
    <footer className="border-border/60 border-t px-4 py-12">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 sm:flex-row">
        <div className="flex items-center gap-2.5">
          <span className="relative flex size-2.5">
            <span className="bg-primary relative inline-flex size-2.5 rounded-full" />
          </span>
          <span className="font-display text-base font-semibold">atlas</span>
          <span className="text-muted-foreground ml-2 text-sm">
            Record. Investigate. Prove. Recover.
          </span>
        </div>
        <p className="text-muted-foreground font-mono text-xs">
          Evidence-first · reversible · reviewable
        </p>
      </div>
    </footer>
  );
}

/* --------------------------- PRIMITIVES --------------------------- */

function SectionHead({
  kicker,
  title,
  desc,
}: {
  kicker: string;
  title: string;
  desc: string;
}) {
  return (
    <div className="max-w-3xl" data-animate>
      <p className="text-primary font-mono text-xs tracking-[0.18em] uppercase">
        {kicker}
      </p>
      <h2 className="font-display mt-4 text-3xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-4xl lg:text-[2.75rem]">
        {title}
      </h2>
      <p className="text-muted-foreground mt-4 text-lg leading-relaxed">{desc}</p>
    </div>
  );
}
