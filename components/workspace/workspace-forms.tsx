"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { CheckCircle2, GitBranch, Save } from "lucide-react";
import {
  connectRepository,
  updateWorkspaceSettings,
  type WorkspaceActionState,
} from "@/app/app/actions";
import { cn } from "@/lib/utils";

const initialState: WorkspaceActionState = { status: "idle" };

function SubmitButton({ label, pendingLabel, icon: Icon }: { label: string; pendingLabel: string; icon: typeof Save }) {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground transition-all hover:-translate-y-0.5 hover:brightness-105 disabled:translate-y-0 disabled:cursor-wait disabled:opacity-60"><Icon className="size-3.5" />{pending ? pendingLabel : label}</button>;
}

function Status({ state }: { state: WorkspaceActionState }) {
  if (!state.message) return null;
  return <div aria-live="polite" className={cn("mt-4 flex items-start gap-2 rounded-lg border px-3 py-2.5 text-xs", state.status === "success" ? "border-ok/20 bg-ok/5 text-ok/80" : "border-fail/20 bg-fail/5 text-fail/80")}>{state.status === "success" && <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" />}<span>{state.message}</span></div>;
}

const fieldClass = "h-11 w-full rounded-lg border border-white/10 bg-black/20 px-3.5 text-sm text-white outline-none transition-colors placeholder:text-white/20 focus:border-primary/40 focus:ring-4 focus:ring-primary/5";

export function ConnectRepositoryForm() {
  const [state, action] = useActionState(connectRepository, initialState);
  return (
    <form action={action} className="rounded-2xl border border-white/10 bg-[#101414] p-6">
      <div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary"><GitBranch className="size-4" /></span><div><h2 className="font-display text-lg font-semibold">Connect a repository</h2><p className="mt-1 text-xs text-white/35">GitHub repositories only for the controlled MVP.</p></div></div>
      <div className="mt-6 grid gap-4">
        <label><span className="mb-2 block text-xs text-white/50">Repository name</span><input className={fieldClass} name="name" required minLength={2} maxLength={80} placeholder="payments-service" /></label>
        <label><span className="mb-2 block text-xs text-white/50">GitHub URL</span><input className={fieldClass} name="repositoryUrl" required type="url" placeholder="https://github.com/acme/payments-service" /></label>
      </div>
      <div className="mt-5"><SubmitButton label="Connect repository" pendingLabel="Connecting…" icon={GitBranch} /></div>
      <Status state={state} />
    </form>
  );
}

export function WorkspaceSettingsForm({ fullName, workspaceName }: { fullName: string; workspaceName: string }) {
  const [state, action] = useActionState(updateWorkspaceSettings, initialState);
  return (
    <form action={action} className="rounded-2xl border border-white/10 bg-[#101414] p-6">
      <h2 className="font-display text-lg font-semibold">Identity and workspace</h2>
      <p className="mt-2 text-xs leading-5 text-white/35">These names appear throughout the control plane and audit views.</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <label><span className="mb-2 block text-xs text-white/50">Your name</span><input className={fieldClass} name="fullName" required minLength={2} maxLength={80} defaultValue={fullName} /></label>
        <label><span className="mb-2 block text-xs text-white/50">Workspace name</span><input className={fieldClass} name="workspaceName" required minLength={2} maxLength={80} defaultValue={workspaceName} /></label>
      </div>
      <div className="mt-5"><SubmitButton label="Save changes" pendingLabel="Saving…" icon={Save} /></div>
      <Status state={state} />
    </form>
  );
}
