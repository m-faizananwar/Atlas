import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, FolderGit2, LogOut, ShieldCheck, Sparkles } from "lucide-react";
import { signOut } from "@/app/auth/actions";
import { requireAccountContext } from "@/lib/workspace";

export const dynamic = "force-dynamic";
export const metadata = { title: "Attach a repository · Atlas" };

export default async function OnboardingPage() {
  const account = await requireAccountContext("/app/onboarding");
  if (account.workspaces.length > 0) redirect("/app");

  return (
    <main className="relative min-h-svh overflow-hidden bg-[#090c0c] px-5 py-8 text-white sm:px-8">
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.16] [background-image:radial-gradient(rgba(255,255,255,0.38)_0.5px,transparent_0.7px)] [background-size:42px_42px] [mask-image:linear-gradient(to_bottom,black,transparent_78%)]" />
      <div aria-hidden className="absolute left-1/2 top-0 h-[380px] w-[680px] -translate-x-1/2 rounded-full bg-primary/[0.08] blur-[120px]" />

      <div className="relative mx-auto flex min-h-[calc(100svh-4rem)] max-w-5xl flex-col">
        <header className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="font-display grid size-8 place-items-center rounded-lg bg-white text-sm font-bold text-black">✦</span>
            <span className="font-display text-lg font-semibold">atlas</span>
          </Link>
          <div className="flex items-center gap-3 text-xs text-white/35">
            <span className="hidden sm:inline">{account.user.email}</span>
            <form action={signOut}>
              <button type="submit" className="grid size-9 place-items-center rounded-lg border border-white/8 hover:bg-white/5 hover:text-white" aria-label="Sign out">
                <LogOut className="size-3.5" />
              </button>
            </form>
          </div>
        </header>

        <section className="grid flex-1 items-center gap-12 py-16 lg:grid-cols-[1fr_0.82fr]">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-primary">Account ready · workspace pending</p>
            <h1 className="font-display mt-5 max-w-2xl text-4xl font-semibold leading-[1.05] tracking-[-0.035em] sm:text-6xl">
              Give Atlas a system to understand.
            </h1>
            <p className="mt-6 max-w-xl text-sm leading-7 text-white/42 sm:text-base">
              Your account starts empty by design. Authorize a GitHub repository and Atlas will create a private workspace for that repository—no sample incidents, invented metrics, or demo data mixed into your product.
            </p>
            <div className="mt-8 flex flex-wrap gap-3 font-mono text-[9px] uppercase tracking-[0.12em] text-white/30">
              <span className="rounded-full border border-white/8 px-3 py-1.5">1 repo = 1 workspace</span>
              <span className="rounded-full border border-white/8 px-3 py-1.5">GitHub installation tokens</span>
              <span className="rounded-full border border-white/8 px-3 py-1.5">Explicit access only</span>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#111515]/95 p-7 shadow-2xl shadow-black/40 sm:p-8">
            <div className="absolute right-0 top-0 size-40 translate-x-10 -translate-y-10 rounded-full bg-primary/10 blur-3xl" />
            <div className="relative">
              <span className="grid size-12 place-items-center rounded-2xl border border-primary/15 bg-primary/[0.07] text-primary"><FolderGit2 className="size-5" /></span>
              <h2 className="font-display mt-6 text-2xl font-semibold">Attach your first repository</h2>
              <p className="mt-3 text-sm leading-6 text-white/38">GitHub shows the official installation screen. You choose exactly which repositories Atlas can read.</p>

              <div className="mt-7 space-y-4">
                <Step icon={ShieldCheck} label="Prove repository access" detail="OAuth, PKCE, and installation ownership verification." />
                <Step icon={Sparkles} label="Create the workspace" detail="Named from the repository and isolated from every other project." />
                <Step icon={ArrowRight} label="Start supervision" detail="Inspect release risk, run ProofPatch, and build real memory." />
              </div>

              {account.githubAppConfigured ? (
                <a href="/api/github/connect" className="mt-8 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-all hover:-translate-y-0.5 hover:brightness-105">
                  Continue with GitHub <ArrowRight className="size-4" />
                </a>
              ) : (
                <div className="mt-8 rounded-xl border border-warn/20 bg-warn/[0.04] p-4 text-xs leading-5 text-warn/80">
                  The Atlas GitHub App credentials are not configured on this host yet.
                </div>
              )}
              <Link href="/demo" className="mt-4 block text-center text-xs text-white/30 hover:text-white/60">Explore the labelled incident sandbox instead</Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function Step({ icon: Icon, label, detail }: { icon: typeof ShieldCheck; label: string; detail: string }) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-white/[0.04] text-primary/75"><Icon className="size-3.5" /></span>
      <div><p className="text-xs font-medium text-white/70">{label}</p><p className="mt-1 text-[11px] leading-5 text-white/30">{detail}</p></div>
    </div>
  );
}
