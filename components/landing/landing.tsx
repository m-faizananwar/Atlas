import Link from "next/link";
import {
  Activity,
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  CircleDot,
  FileText,
  GitFork,
  Play,
  Radio,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  Terminal,
} from "lucide-react";

import { ProductShowcase } from "@/components/landing/product-showcase";
import { SiteNav } from "@/components/landing/site-nav";
import { SmoothScroll } from "@/components/landing/smooth-scroll";

export function Landing() {
  return (
    <div id="top" className="landing-root dark relative min-h-svh overflow-x-clip bg-[#050607] text-foreground">
      <AmbientField />
      <SiteNav />
      <SmoothScroll />
      <main>
        <Hero />
        <TrustRail />
        <ProductStory />
        <DeliveryLoop />
        <ProofGate />
        <Principles />
        <FinalCTA />
      </main>
      <Footer />
    </div>
  );
}

function AmbientField() {
  return (
    <div aria-hidden className="landing-ambient pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className="aurora aurora-one" />
      <div className="aurora aurora-two" />
      <div className="aurora aurora-three" />
      <div className="landing-grid" />
      <div className="landing-vignette" />
    </div>
  );
}

function Hero() {
  return (
    <section className="relative px-3 pt-20 sm:px-5 sm:pt-24">
      <div className="hero-glass grain relative mx-auto flex min-h-[calc(100svh-6rem)] max-w-[1500px] overflow-hidden rounded-[2rem] border border-white/10">
        <div aria-hidden className="hero-atmosphere">
          <div className="hero-glow" />
          <div className="hero-orbit orbit-one" />
          <div className="hero-orbit orbit-two" />
          <div className="hero-orbit orbit-three" />
        </div>

        <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-col items-center justify-center px-5 py-24 text-center sm:px-10">
          <div className="animate-rise hero-eyebrow">
            <span><i /> Atlas is online</span>
            <span className="hero-eyebrow-divider" />
            <span>Supervised AI delivery</span>
          </div>

          <h1 className="animate-rise font-display mt-7 w-full max-w-5xl text-[clamp(3.5rem,8vw,7.7rem)] leading-[0.88] font-semibold tracking-[-0.065em] text-balance text-white [animation-delay:60ms]">
            Stop shipping fixes <span className="hero-shimmer">unproven.</span>
          </h1>

          <p className="animate-rise mt-8 w-full max-w-2xl text-base leading-relaxed text-balance text-white/60 [animation-delay:120ms] sm:text-lg">
            Atlas investigates production incidents from linked evidence, explores the
            timeline you did not take, and lets Codex repair code only behind an
            immutable red-to-green proof gate.
          </p>

          <div className="animate-rise mt-9 flex flex-col items-center gap-3 [animation-delay:180ms] sm:flex-row">
            <Link href="/demo" className="liquid-button liquid-button-primary group">
              <Play className="size-4 fill-current" />
              Run the demo
              <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
            <Link href="/signup" className="liquid-button liquid-button-secondary">
              Create workspace <ArrowRight className="size-4" />
            </Link>
          </div>

          <div className="animate-rise mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 font-mono text-[10px] tracking-wide text-white/38 [animation-delay:240ms] sm:text-[11px]">
            <span>NO ACCOUNT REQUIRED</span>
            <span>SEEDED TELEMETRY, CLEARLY LABELLED</span>
            <span>REAL SANDBOX TEST</span>
          </div>
        </div>

        <div className="hero-float hero-float-left glass-surface" aria-hidden>
          <span><Radio size={14} /> Flight Recorder</span>
          <strong>Every event. One timeline.</strong>
          <div className="mini-wave"><i /><i /><i /><i /><i /><i /><i /><i /></div>
        </div>
        <div className="hero-float hero-float-right glass-surface" aria-hidden>
          <span><ShieldCheck size={14} /> Proof gate</span>
          <strong><i className="fail-dot" /> Red <ArrowRight size={13} /> <i className="ok-dot" /> Green</strong>
          <small>Identical regression test</small>
        </div>

        <a href="#product" className="hero-scroll">
          <span><ArrowDown size={15} /></span>
          Explore the loop
        </a>
      </div>
    </section>
  );
}

function TrustRail() {
  return (
    <section aria-label="Atlas implementation highlights" className="px-5 py-10">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-4 text-xs text-white/48 sm:justify-between">
        <span className="trust-mark"><Sparkles size={14} /> GPT-5.6 Investigator</span>
        <i className="trust-divider" />
        <span className="trust-mark"><Terminal size={14} /> Codex repair</span>
        <i className="trust-divider" />
        <span className="trust-mark"><CircleDot size={14} /> Evidence-linked claims</span>
        <i className="trust-divider" />
        <span className="trust-mark"><ShieldCheck size={14} /> Human approval</span>
      </div>
    </section>
  );
}

function ProductStory() {
  return (
    <section id="product" className="scroll-mt-24 px-4 py-20 sm:px-6 sm:py-28">
      <div className="mx-auto max-w-[1400px]">
        <div className="grid gap-8 lg:grid-cols-[0.78fr_1.22fr] lg:items-end">
          <SectionHead
            kicker="One incident. One system."
            title="From broken release to proven recovery."
            desc="Atlas turns the fragments your machines already witnessed into one supervised flow. Explore the same seeded checkout incident across four decisive moments."
          />
          <p data-animate className="max-w-xl text-sm leading-relaxed text-white/43 lg:ml-auto lg:text-right">
            Product preview · synthetic scenario data. The public demo replays the full
            event stream without credentials while its regression test executes for real.
          </p>
        </div>
        <div className="mt-12" data-animate-card>
          <ProductShowcase />
        </div>
      </div>
    </section>
  );
}

const loopStages = [
  { index: "01", icon: Activity, title: "Release Commander", when: "Before", text: "Reads the diff, migration surface, and flag changes before the release moves." },
  { index: "02", icon: Radio, title: "Flight Recorder", when: "During", text: "Preserves deploy events, actors, signals, and evidence in one ordered record." },
  { index: "03", icon: ScanSearch, title: "Investigator + TimeShift", when: "Incident", text: "Builds an evidence-linked causal chain, then branches the timeline at the intervention." },
  { index: "04", icon: ShieldCheck, title: "ProofPatch", when: "Repair", text: "Lets Codex change scoped source only, then independently enforces red-to-green proof." },
  { index: "05", icon: FileText, title: "Engineering Memory", when: "After", text: "Carries the causal record, recovery, and prevention insight into the postmortem." },
];

function DeliveryLoop() {
  return (
    <section id="workflow" className="scroll-mt-24 px-4 py-20 sm:px-6 sm:py-28">
      <div className="mx-auto max-w-[1400px]">
        <SectionHead
          kicker="The supervised delivery loop"
          title="One continuous line of evidence."
          desc="Each stage inherits the facts produced by the one before it. Nothing consequential happens until an engineer approves it."
        />
        <div className="loop-stack mt-14">
          {loopStages.map((stage) => {
            const Icon = stage.icon;
            return (
              <article key={stage.title} data-animate-card className="loop-card glass-surface">
                <div className="loop-number">{stage.index}</div>
                <div className="loop-icon"><Icon size={20} strokeWidth={1.6} /></div>
                <div className="loop-copy"><span>{stage.when}</span><h3>{stage.title}</h3><p>{stage.text}</p></div>
                <ArrowUpRight className="loop-arrow" size={18} />
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function ProofGate() {
  return (
    <section id="proof" className="scroll-mt-24 px-4 py-20 sm:px-6 sm:py-28">
      <div className="proof-feature grain relative mx-auto max-w-[1400px] overflow-hidden rounded-[2.25rem] border border-white/10">
        <div className="proof-feature-glow" aria-hidden />
        <div className="relative z-10 grid gap-14 px-6 py-14 sm:px-12 sm:py-20 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div data-animate>
            <p className="section-kicker"><ShieldCheck size={14} /> The immutable gate</p>
            <h2 className="font-display mt-5 max-w-xl text-4xl leading-[1.02] font-semibold tracking-[-0.04em] text-balance sm:text-5xl">
              AI proposes. Executable proof decides.
            </h2>
            <p className="mt-6 max-w-xl leading-relaxed text-white/55">
              Atlas creates the incident-specific regression oracle before Codex starts.
              The repair stays locked unless the identical test fails before the change
              and passes after it.
            </p>
            <div className="mt-7 flex flex-wrap gap-2">
              {["Test locked first", "One-file allowlist", "Network disabled", "Human approves"].map((item) => (
                <span key={item} className="proof-chip"><Check size={12} /> {item}</span>
              ))}
            </div>
          </div>

          <div data-animate-card className="proof-console glass-surface">
            <div className="proof-console-head"><span><i /><i /><i /></span><p>atlas sandbox / proof-gate</p><em>immutable test</em></div>
            <div className="proof-console-body">
              <p className="console-muted">$ node --test incident-2481.test.ts</p>
              <div className="console-result console-red"><span>×</span><p><strong>cache namespace fallback is absent</strong><small>before patch · exit 1</small></p></div>
              <div className="console-process"><i /><span>Codex edits cache-client.ts</span><i /></div>
              <p className="console-muted">$ node --test incident-2481.test.ts</p>
              <div className="console-result console-green"><span>✓</span><p><strong>fallback protects a cold v2 cache</strong><small>after patch · exit 0</small></p></div>
              <div className="console-approved"><ShieldCheck size={15} /> Verification passed · ready for review</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const principles = [
  { icon: CircleDot, title: "Evidence before confidence", text: "Every causal claim links to a commit, log line, metric window, or flag event." },
  { icon: GitFork, title: "Uncertainty stays visible", text: "Observed, inferred, and uncertain relationships are classified instead of flattened." },
  { icon: ShieldCheck, title: "Approval before consequence", text: "Atlas proposes patches and recovery. The operator remains the release authority." },
];

function Principles() {
  return (
    <section className="px-4 py-20 sm:px-6 sm:py-28">
      <div className="mx-auto max-w-[1400px]">
        <div className="mx-auto max-w-3xl text-center" data-animate>
          <p className="section-kicker justify-center">Trust is a product feature</p>
          <h2 className="font-display mt-5 text-4xl leading-tight font-semibold tracking-[-0.04em] text-balance sm:text-5xl">Built to earn the next permission.</h2>
        </div>
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {principles.map((item) => <article key={item.title} data-animate-card className="principle-card glass-surface"><item.icon size={21} strokeWidth={1.6} /><h3>{item.title}</h3><p>{item.text}</p></article>)}
        </div>
      </div>
    </section>
  );
}

function FinalCTA() {
  return (
    <section id="access" className="px-4 pt-16 pb-28 sm:px-6">
      <div className="final-cta grain relative mx-auto max-w-[1400px] overflow-hidden rounded-[2.5rem] border border-white/10 px-6 py-20 text-center sm:py-28">
        <div className="final-cta-orb" aria-hidden />
        <div className="relative z-10" data-animate>
          <p className="section-kicker justify-center"><Sparkles size={14} /> The full loop is ready</p>
          <h2 className="font-display mx-auto mt-6 max-w-4xl text-5xl leading-[0.98] font-semibold tracking-[-0.055em] text-balance sm:text-7xl">Watch a release break.<br /><span>Watch Atlas prove the way back.</span></h2>
          <p className="mx-auto mt-6 max-w-xl text-white/52">No login, API key, database, or GitHub connection required. Synthetic telemetry is labelled; sandbox verification is real.</p>
          <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/demo" className="liquid-button liquid-button-primary group"><Play className="size-4 fill-current" /> Run the demo <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" /></Link>
            <Link href="/signup" className="liquid-button liquid-button-secondary">Create workspace <ArrowRight className="size-4" /></Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-white/8 px-5 py-10">
      <div className="mx-auto flex max-w-[1400px] flex-col items-center justify-between gap-5 sm:flex-row">
        <div className="flex items-center gap-3"><span className="atlas-mark">✦</span><span className="font-display text-lg font-semibold">atlas</span><span className="hidden text-sm text-white/35 md:inline">The AI operating system for software delivery.</span></div>
        <p className="font-mono text-[10px] tracking-wide text-white/32">EVIDENCE-FIRST · SUPERVISED · PROVEN</p>
      </div>
    </footer>
  );
}

function SectionHead({ kicker, title, desc }: { kicker: string; title: string; desc: string }) {
  return <div className="max-w-3xl" data-animate><p className="section-kicker">{kicker}</p><h2 className="font-display mt-5 text-4xl leading-[1.02] font-semibold tracking-[-0.04em] text-balance sm:text-5xl lg:text-6xl">{title}</h2><p className="mt-5 max-w-2xl text-base leading-relaxed text-white/50 sm:text-lg">{desc}</p></div>;
}
