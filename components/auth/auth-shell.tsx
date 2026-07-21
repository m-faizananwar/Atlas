import Link from "next/link";
import { Activity, GitBranch, ShieldCheck, Waypoints } from "lucide-react";

const systemSignals = [
  { icon: Activity, label: "Observe", detail: "releases + telemetry" },
  { icon: Waypoints, label: "Explain", detail: "evidence-linked cause" },
  { icon: ShieldCheck, label: "Prove", detail: "red → green gate" },
  { icon: GitBranch, label: "Recover", detail: "approval required" },
];

export function AuthShell({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <main className="auth-canvas grain relative min-h-svh overflow-hidden bg-[#050707]">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -top-52 -right-40 size-[38rem] rounded-full bg-[radial-gradient(circle,rgba(159,238,214,0.18),transparent_66%)] blur-3xl" />
        <div className="absolute -bottom-72 -left-48 size-[42rem] rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.06),transparent_68%)] blur-3xl" />
        <div className="absolute inset-0 opacity-[0.16] [background-image:linear-gradient(rgba(255,255,255,0.055)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.055)_1px,transparent_1px)] [background-size:72px_72px] [mask-image:linear-gradient(to_bottom,black,transparent_80%)]" />
      </div>

      <div className="relative mx-auto grid min-h-svh max-w-[1500px] lg:grid-cols-[1.05fr_0.95fr]">
        <section className="auth-story relative hidden min-h-svh flex-col justify-between border-r border-white/8 p-10 lg:flex xl:p-14">
          <Link href="/" className="flex items-center gap-3 self-start">
            <span className="font-display grid size-9 place-items-center rounded-[0.7rem] bg-white text-lg font-bold text-black">✦</span>
            <span className="font-display text-xl font-semibold tracking-tight">atlas</span>
            <span className="rounded-full border border-white/10 px-2 py-0.5 font-mono text-[9px] tracking-[0.16em] text-white/40">PRIVATE BETA</span>
          </Link>

          <div className="max-w-xl py-16">
            <p className="font-mono text-[10px] tracking-[0.2em] text-primary/75 uppercase">Your operational nervous system</p>
            <h2 className="font-display mt-5 text-5xl leading-[1.02] font-medium tracking-[-0.04em] text-balance text-white xl:text-6xl">
              Software that can tell you where it hurts.
            </h2>
            <p className="mt-6 max-w-lg text-[15px] leading-7 text-white/48">
              Atlas keeps the release, evidence, repair, and memory in one supervised workspace. The system can investigate and prove; people still decide when it acts.
            </p>

            <div className="mt-12 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10">
              {systemSignals.map((signal) => (
                <div key={signal.label} className="bg-[#0b0e0e]/95 p-5">
                  <signal.icon className="size-4 text-primary" strokeWidth={1.7} />
                  <p className="mt-5 text-sm font-medium text-white/90">{signal.label}</p>
                  <p className="mt-1 font-mono text-[10px] text-white/35">{signal.detail}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 font-mono text-[10px] tracking-[0.12em] text-white/30 uppercase">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-primary" />
            </span>
            Evidence-first · approval-locked
          </div>
        </section>

        <section className="flex min-h-svh items-center justify-center px-5 py-10 sm:px-10 lg:px-14">
          <div className="auth-form-glass w-full max-w-[480px] animate-rise rounded-[1.75rem] border border-white/10 p-6 sm:p-9">
            <Link href="/" className="mb-12 flex items-center gap-2.5 lg:hidden">
              <span className="font-display grid size-8 place-items-center rounded-lg bg-white font-bold text-black">✦</span>
              <span className="font-display text-lg font-semibold">atlas</span>
            </Link>
            <p className="font-mono text-[10px] tracking-[0.18em] text-primary uppercase">{eyebrow}</p>
            <h1 className="font-display mt-4 text-4xl leading-tight font-semibold tracking-[-0.035em] text-white">{title}</h1>
            <p className="mt-3 max-w-md text-sm leading-6 text-white/45">{description}</p>
            <div className="mt-9">{children}</div>
          </div>
        </section>
      </div>
    </main>
  );
}
